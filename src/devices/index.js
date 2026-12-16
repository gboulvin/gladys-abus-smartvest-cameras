// -----------------------------------------------------------------------------
// Devices: the installation read from the ABUS cloud becomes Gladys devices.
//
//   panel   the control panel: arm / home-arm switches, alarm, tamper
//   zone    one detector (motion, opening, smoke...): state, tamper, battery
//   camera  one camera: image only (see onGetImage in index.js)
//
// Platform ids (panel/zone/camera ids of the cloud) build the external ids:
// they are forever, never derive them from a name.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORY,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { ALARM_MODES, ZONE_KINDS } from '../client.js';

export const DEVICE_TYPES = { PANEL: 'panel', ZONE: 'zone', CAMERA: 'camera' };
export const FEATURES = {
  ARMED: 'armed',
  HOME: 'home',
  ALARM: 'alarm',
  TAMPER: 'tamper',
  STATE: 'state',
  BATTERY_LOW: 'battery-low',
  IMAGE: 'image',
};

// Scene trigger keys, as declared in the manifest (keys are forever).
export const TRIGGERS = {
  ALARM_TRIGGERED: 'alarm_triggered',
  MODE_CHANGED: 'mode_changed',
  TAMPER_DETECTED: 'tamper_detected',
  ZONE_TRIGGERED: 'zone_triggered',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

const binary = (name, externalId, category, type, extra = {}) => ({
  name,
  external_id: externalId,
  category,
  type,
  min: 0,
  max: 1,
  read_only: true,
  has_feedback: false,
  keep_history: true,
  ...extra,
});

const ZONE_CATEGORY = {
  [ZONE_KINDS.MOTION]: CATEGORY.MOTION_SENSOR,
  [ZONE_KINDS.OPENING]: CATEGORY.OPENING_SENSOR,
  [ZONE_KINDS.SMOKE]: CATEGORY.SMOKE_SENSOR,
  [ZONE_KINDS.OTHER]: CATEGORY.OPENING_SENSOR,
};

const idsOf = (gladys, type, id) => gladys.externalIds(type, id);

function buildPanel(gladys, panel) {
  const ids = idsOf(gladys, DEVICE_TYPES.PANEL, panel.id);
  const writable = { read_only: false, has_feedback: true };
  return {
    name: panel.name,
    external_id: ids.device,
    features: [
      binary('Armed', ids.feature(FEATURES.ARMED), CATEGORY.SWITCH, TYPE.SWITCH.BINARY, writable),
      binary(
        'Home mode',
        ids.feature(FEATURES.HOME),
        CATEGORY.SWITCH,
        TYPE.SWITCH.BINARY,
        writable,
      ),
      binary('Alarm', ids.feature(FEATURES.ALARM), CATEGORY.SIREN, TYPE.SIREN.BINARY),
      binary('Tamper', ids.feature(FEATURES.TAMPER), CATEGORY.TAMPER, TYPE.TAMPER.BINARY),
    ],
    // Gladys polls once a minute at most; the refresh interval of the config
    // is applied by skipping polls (createPoller).
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
  };
}

function buildZone(gladys, zone) {
  const ids = idsOf(gladys, DEVICE_TYPES.ZONE, zone.id);
  return {
    name: zone.name,
    external_id: ids.device,
    features: [
      binary(zone.name, ids.feature(FEATURES.STATE), ZONE_CATEGORY[zone.kind], TYPE.SENSOR.BINARY),
      binary('Tamper', ids.feature(FEATURES.TAMPER), CATEGORY.TAMPER, TYPE.TAMPER.BINARY),
      binary(
        'Battery low',
        ids.feature(FEATURES.BATTERY_LOW),
        CATEGORY.BATTERY_LOW,
        TYPE.BATTERY_LOW.BINARY,
      ),
    ],
  };
}

function buildCamera(gladys, camera) {
  const ids = idsOf(gladys, DEVICE_TYPES.CAMERA, camera.id);
  return {
    name: camera.name,
    external_id: ids.device,
    features: [
      {
        name: 'Image',
        external_id: ids.feature(FEATURES.IMAGE),
        category: CATEGORY.CAMERA,
        type: TYPE.CAMERA.IMAGE,
        // No range for an image, but Gladys stores min and max NOT NULL.
        min: 0,
        max: 0,
        read_only: true,
        has_feedback: false,
        keep_history: false,
      },
    ],
  };
}

/** The discovery payload: panel, zones and cameras of the installation. */
export function buildDiscoveredDevices(gladys, installation) {
  return [
    buildPanel(gladys, installation.panel),
    ...installation.zones.map((zone) => buildZone(gladys, zone)),
    ...installation.cameras.map((camera) => buildCamera(gladys, camera)),
  ];
}

/**
 * Which item of the installation a Gladys device is, from its external_id.
 * @returns {{ type: string, item: object } | undefined}
 */
export function findTarget(gladys, installation, externalId) {
  if (!installation) {
    return undefined;
  }
  if (idsOf(gladys, DEVICE_TYPES.PANEL, installation.panel.id).device === externalId) {
    return { type: DEVICE_TYPES.PANEL, item: installation.panel };
  }
  const zone = installation.zones.find(
    (z) => idsOf(gladys, DEVICE_TYPES.ZONE, z.id).device === externalId,
  );
  if (zone) {
    return { type: DEVICE_TYPES.ZONE, item: zone };
  }
  const camera = installation.cameras.find(
    (c) => idsOf(gladys, DEVICE_TYPES.CAMERA, c.id).device === externalId,
  );
  return camera ? { type: DEVICE_TYPES.CAMERA, item: camera } : undefined;
}

const flag = (value) => (value ? 1 : 0);

/** The states of every feature that reads from the installation. */
export function buildStates(gladys, installation) {
  const { panel } = installation;
  const panelIds = idsOf(gladys, DEVICE_TYPES.PANEL, panel.id);
  const state = (externalId, value) => ({
    device_feature_external_id: externalId,
    state: flag(value),
  });
  return [
    state(panelIds.feature(FEATURES.ARMED), panel.mode === ALARM_MODES.ARMED),
    state(panelIds.feature(FEATURES.HOME), panel.mode === ALARM_MODES.HOME),
    state(panelIds.feature(FEATURES.ALARM), panel.alarm),
    state(panelIds.feature(FEATURES.TAMPER), panel.tamper),
    ...installation.zones.flatMap((zone) => {
      const ids = idsOf(gladys, DEVICE_TYPES.ZONE, zone.id);
      return [
        state(ids.feature(FEATURES.STATE), zone.triggered),
        state(ids.feature(FEATURES.TAMPER), zone.tamper),
        state(ids.feature(FEATURES.BATTERY_LOW), zone.battery_low),
      ];
    }),
  ];
}

/**
 * The scene events born from the change between two reads: one per
 * TRANSITION (0 -> 1), never one per read (the core admits 300 events/min).
 * `data` is flat and only holds keys the manifest triggers declare.
 */
export function detectEvents(gladys, previous, current) {
  if (!previous) {
    return [];
  }
  const panelDevice = idsOf(gladys, DEVICE_TYPES.PANEL, current.panel.id).device;
  const events = [];
  const rose = (before, now) => Boolean(now) && !before;
  const zonePairs = current.zones.map((zone) => ({
    zone,
    before: previous.zones.find((z) => z.id === zone.id),
    device: idsOf(gladys, DEVICE_TYPES.ZONE, zone.id).device,
  }));
  const triggered = zonePairs.filter(
    ({ zone, before }) => before && rose(before.triggered, zone.triggered),
  );

  if (previous.panel.mode !== current.panel.mode) {
    events.push({
      key: TRIGGERS.MODE_CHANGED,
      data: { device: panelDevice, mode: current.panel.mode, previous_mode: previous.panel.mode },
    });
  }
  if (rose(previous.panel.alarm, current.panel.alarm)) {
    events.push({
      key: TRIGGERS.ALARM_TRIGGERED,
      data: { device: panelDevice, mode: current.panel.mode, zone: triggered[0]?.zone.name ?? '' },
    });
  }
  if (rose(previous.panel.tamper, current.panel.tamper)) {
    events.push({
      key: TRIGGERS.TAMPER_DETECTED,
      data: { device: panelDevice, source: current.panel.name },
    });
  }
  for (const { zone, before, device } of zonePairs) {
    if (before && rose(before.tamper, zone.tamper)) {
      events.push({ key: TRIGGERS.TAMPER_DETECTED, data: { device, source: zone.name } });
    }
  }
  for (const { zone, device } of triggered) {
    events.push({
      key: TRIGGERS.ZONE_TRIGGERED,
      data: { device, zone: zone.name, kind: zone.kind },
    });
  }
  return events;
}

/**
 * Publish the states of a fresh read and fire the scene events it implies.
 * `previous` is the read before (undefined on the first one: no event, the
 * integration cannot tell what happened while it was off).
 */
export async function publishInstallation(gladys, previous, current) {
  await gladys.publishChangedStates(buildStates(gladys, current));
  for (const { key, data } of detectEvents(gladys, previous, current)) {
    await gladys.publishSceneEvent(key, data);
  }
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 60 s interval does not slip to 120 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * `onPoll` throttle: Gladys polls every minute, the user's `poll_frequency`
 * (seconds) decides which polls actually read the cloud.
 */
export function createPoller() {
  let lastRead;
  return async function poll(config, read) {
    const now = Date.now();
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await read();
    lastRead = now;
    return true;
  };
}
