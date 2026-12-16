// -----------------------------------------------------------------------------
// Entry point: SDK wiring only. Handlers are registered BEFORE connect(); the
// logic lives in src/ (client, devices, service, scenes, widgets).
// The SDK reads GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN /
// GLADYS_INTEGRATION_SELECTOR itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createPoller, DEVICE_TYPES, findTarget } from './src/devices/index.js';
import { Service } from './src/service.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = new Service(gladys);
let config = normalizeConfig();

const NOT_CONFIGURED = {
  en: 'Set the ABUS e-mail and password in the configuration.',
  fr: 'Renseignez l’e-mail et le mot de passe ABUS dans la configuration.',
  de: 'Tragen Sie E-Mail und Passwort von ABUS in der Konfiguration ein.',
  es: 'Indique el correo y la contraseña de ABUS en la configuración.',
};

// Report the application-level status shown in the Configuration screen.
async function reportStatus() {
  if (!service.configured) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
  } else if (service.lastError) {
    await gladys.setConnectionStatus(false, {
      en: 'The ABUS cloud cannot be reached or refuses the account.',
      fr: 'Le cloud ABUS est injoignable ou refuse le compte.',
      de: 'Die ABUS-Cloud ist nicht erreichbar oder lehnt das Konto ab.',
      es: 'La nube ABUS no es accesible o rechaza la cuenta.',
    });
  } else {
    await gladys.setConnectionStatus(true);
  }
}

async function publishAll() {
  try {
    await service.publishDevices();
  } catch (err) {
    logger.error('Reading the ABUS installation failed', err.message);
  }
  await reportStatus();
  refreshWidgets(gladys);
}

// Discovery: the devices come from the user's ABUS installation.
gladys.onScanRequest(async () => {
  await service.publishDevices();
});

// Commands: the Armed / Home mode switches of the panel.
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.applySwitch(feature, value);
  refreshWidgets(gladys);
});

// Cameras: a fresh frame on demand (dashboard live view, chat intent).
gladys.onGetImage((device) => service.captureImage(device.external_id));

// Polling: Gladys polls the panel once a minute; the user's refresh interval
// is applied by skipping polls. One cloud read refreshes every device.
const poll = createPoller();
gladys.onPoll(async (device) => {
  const target = findTarget(gladys, service.installation, device.external_id);
  if (target && target.type !== DEVICE_TYPES.PANEL) {
    return;
  }
  if (!service.configured) {
    return;
  }
  await poll(config, async () => {
    try {
      await service.refresh();
    } finally {
      await reportStatus().catch(() => {});
    }
  });
});

// Manifest action: the "Test the connection" button.
gladys.onAction('test_connection', async () => {
  if (!service.configured) {
    return NOT_CONFIGURED;
  }
  const { zones, cameras } = await service.refresh({ silent: true });
  return {
    en: `Connected: ${zones.length} detector(s), ${cameras.length} camera(s).`,
    fr: `Connecté : ${zones.length} détecteur(s), ${cameras.length} caméra(s).`,
    de: `Verbunden: ${zones.length} Melder, ${cameras.length} Kamera(s).`,
    es: `Conectado: ${zones.length} detector(es), ${cameras.length} cámara(s).`,
  };
});

for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(service, { fields }));
}

for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, () => widget.get(service));
  gladys.onWidgetAction(key, (actionKey, params) => widget.action(service, { actionKey, params }));
}

gladys.onConfigUpdated(async (newConfig) => {
  config = normalizeConfig(newConfig);
  service.configure(config);
  await publishAll();
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    service.configure(config);
    await publishAll();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Logs.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => logger.info(`Received ${signal} -> graceful shutdown`));

logger.info('Starting the ABUS Smartvest / cameras integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
