import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Service } from '../src/service.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SCENE_TRIGGER_KEYS, detectEvents } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { normalizeInstallation } from '../src/client.js';
import { createFakeCloud, CONFIG, RAW_INSTALLATION } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaration = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function setup() {
  const gladys = createFakeGladys();
  const cloud = createFakeCloud();
  const service = new Service(gladys, { fetchImpl: (url, init) => cloud.fetch(url, init) });
  service.configure(normalizeConfig(CONFIG));
  return { gladys, cloud, service };
}

const assertOutputsDeclared = (key, outputs) => {
  const declared = keysOf(declaration('scene_actions', key).outputs);
  for (const name of Object.keys(outputs)) {
    assert.ok(declared.includes(name), `output "${name}" of ${key} is not declared`);
  }
};

test('set_alarm_mode changes the mode and reports it', async () => {
  const { cloud, service } = setup();
  const outputs = await SCENE_ACTIONS.set_alarm_mode(service, { fields: { mode: 'armed' } });
  assert.deepEqual(outputs, { mode: 'armed', success: true });
  assert.equal(cloud.raw.panel.mode, 'armed');
  assertOutputsDeclared('set_alarm_mode', outputs);
});

test('set_alarm_mode rejects an unknown mode', async () => {
  const { service } = setup();
  await assert.rejects(SCENE_ACTIONS.set_alarm_mode(service, { fields: { mode: 'x' } }));
});

test('refresh_status returns the declared outputs', async () => {
  const { cloud, service } = setup();
  cloud.raw.zones[0].triggered = true;
  const outputs = await SCENE_ACTIONS.refresh_status(service);
  assert.deepEqual(outputs, { mode: 'disarmed', alarm: false, open_zones: 1 });
  assertOutputsDeclared('refresh_status', outputs);
});

test('take_snapshot publishes the camera image', async () => {
  const { gladys, service } = setup();
  const camera = gladys.externalIds('camera', 'c1').device;
  const outputs = await SCENE_ACTIONS.take_snapshot(service, { fields: { camera } });
  assert.deepEqual(outputs, { captured: true });
  assertOutputsDeclared('take_snapshot', outputs);
});

test('the data of every trigger only carries declared keys, as primitives', () => {
  const before = normalizeInstallation(RAW_INSTALLATION());
  const raw = RAW_INSTALLATION();
  raw.panel.mode = 'armed';
  raw.panel.alarm = true;
  raw.panel.tamper = true;
  raw.zones[0].triggered = true;
  raw.zones[0].tamper = true;
  const events = detectEvents(createFakeGladys(), before, normalizeInstallation(raw));
  assert.deepEqual(new Set(events.map((e) => e.key)), new Set(SCENE_TRIGGER_KEYS));
  for (const { key, data } of events) {
    const trigger = declaration('scene_triggers', key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(typeof value !== 'object', `${key}: data.${name} must be a primitive`);
    }
    for (const field of trigger.fields.filter((f) => f.options)) {
      const values = field.options.map((o) => o.value);
      assert.ok(values.includes(data[field.key]), `${key}: ${field.key}=${data[field.key]}`);
    }
  }
});
