// Dashboard widget (declarative content rendered by the Gladys core).

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { ALARM_MODES } from './client.js';

export const SECURITY_STATUS_WIDGET = 'security_status';

const BUTTON_ACTIONS = { ARM: 'arm', HOME: 'home', DISARM: 'disarm' };
const ACTION_MODES = {
  [BUTTON_ACTIONS.ARM]: ALARM_MODES.ARMED,
  [BUTTON_ACTIONS.HOME]: ALARM_MODES.HOME,
  [BUTTON_ACTIONS.DISARM]: ALARM_MODES.DISARMED,
};

const MODE_STATUS = {
  [ALARM_MODES.ARMED]: {
    value: { en: 'Armed', fr: 'Armée', de: 'Scharf', es: 'Armada' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [ALARM_MODES.HOME]: {
    value: { en: 'Home mode', fr: 'Mode maison', de: 'Heimmodus', es: 'Modo casa' },
    color: WIDGET_COLORS.INFO,
  },
  [ALARM_MODES.DISARMED]: {
    value: { en: 'Disarmed', fr: 'Désarmée', de: 'Unscharf', es: 'Desarmada' },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [SECURITY_STATUS_WIDGET]: {
    async get(service) {
      if (!service.configured) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: text(
                'Set your ABUS account in the integration configuration.',
                "Renseignez votre compte ABUS dans la configuration de l'intégration.",
                'Tragen Sie Ihr ABUS-Konto in der Konfiguration der Integration ein.',
                'Indique su cuenta ABUS en la configuración de la integración.',
              ),
            },
          ],
        };
      }
      let installation = service.installation;
      if (!installation) {
        try {
          installation = await service.refresh({ silent: true });
        } catch {
          // Shown below through lastError.
        }
      }
      if (!installation) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: text('ABUS cloud', 'Cloud ABUS', 'ABUS-Cloud', 'Nube ABUS'),
                  icon: 'cloud-off',
                  value: text('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
                  color: WIDGET_COLORS.DANGER,
                },
              ],
            },
          ],
        };
      }
      const { panel, zones } = installation;
      const open = zones.filter((zone) => zone.triggered);
      const items = [
        {
          label: text('Alarm mode', "Mode de l'alarme", 'Alarmmodus', 'Modo de alarma'),
          icon: 'shield',
          ...MODE_STATUS[panel.mode],
        },
        {
          label: text('Alarm', 'Alarme', 'Alarm', 'Alarma'),
          icon: 'bell',
          value: panel.alarm
            ? text('TRIGGERED', 'DÉCLENCHÉE', 'AUSGELÖST', 'ACTIVADA')
            : text('Quiet', 'Au calme', 'Ruhig', 'Tranquila'),
          color: panel.alarm ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
        },
        {
          label: text('Open zones', 'Zones ouvertes', 'Offene Zonen', 'Zonas abiertas'),
          icon: 'door-open',
          value: open.length ? open.map((zone) => zone.name).join(', ') : '0',
          color: open.length ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
        },
      ];
      const components = [{ type: 'status', items }];
      components.push(
        button(BUTTON_ACTIONS.ARM, text('Arm', 'Armer', 'Scharfschalten', 'Armar'), 'primary'),
        button(BUTTON_ACTIONS.HOME, text('Home mode', 'Mode maison', 'Heimmodus', 'Modo casa')),
        button(BUTTON_ACTIONS.DISARM, text('Disarm', 'Désarmer', 'Unscharf', 'Desarmar')),
      );
      return { ttl_seconds: 60, components };
    },

    async action(service, { actionKey }) {
      const mode = ACTION_MODES[actionKey];
      if (!mode) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      await service.setMode(mode);
      return MODE_STATUS[mode].value;
    },
  },
};

function button(key, label, style = 'secondary') {
  return { type: 'button', label, style, action: { key } };
}

/** Ask the core to re-pull every widget now (fire-and-forget, rate-limited). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
