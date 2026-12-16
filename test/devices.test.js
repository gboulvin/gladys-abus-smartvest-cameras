import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_TYPES,
  buildDiscoveredDevices,
  buildStates,
  createPoller,
  detectEvents,
  findTarget,
  publishInstallation,
} from '../src/devices/index.js';
import { normalizeInstallation } from '../src/client.js';
import { RAW_INSTALLATION } from './helpers.js';

const gladys = createFakeGladys();
const installation = (patch = (raw) => raw) => normalizeInstallation(patch(RAW_INSTALLATION()));

test('Gladys accepts the discovery payload: panel, zones and cameras', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, installation()));
  assert.equal(fresh.fake.discoveredDevices.length, 5);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, installation())) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('external ids come from the platform ids, never from the names', () => {
  const renamed = installation((raw) => {
    raw.zones[0].name = 'Renamed';
    return raw;
  });
  const before = buildDiscoveredDevices(gladys, installation()).map((d) => d.external_id);
  const after = buildDiscoveredDevices(gladys, renamed).map((d) => d.external_id);
  assert.deepEqual(after, before);
});

test('only the panel is polled', () => {
  const devices = buildDiscoveredDevices(gladys, installation());
  const polled = devices.filter((d) => d.poll_frequency !== undefined);
  assert.equal(polled.length, 1);
  assert.equal(polled[0].poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(polled[0].should_poll, true);
});

test('findTarget routes an external id to its item', () => {
  const inst = installation();
  const ids = (type, id) => gladys.externalIds(type, id).device;
  assert.equal(findTarget(gladys, inst, ids('panel', 'SV-1001')).type, DEVICE_TYPES.PANEL);
  assert.equal(findTarget(gladys, inst, ids('zone', 'z2')).item.name, 'Front door');
  assert.equal(findTarget(gladys, inst, ids('camera', 'c1')).type, DEVICE_TYPES.CAMERA);
  assert.equal(findTarget(gladys, inst, 'ext:nope'), undefined);
  assert.equal(findTarget(gladys, undefined, 'x'), undefined);
});

test('states reflect the mode, alarm, zones and batteries', () => {
  const inst = installation((raw) => {
    raw.panel.mode = 'home';
    raw.zones[0].triggered = true;
    return raw;
  });
  const fresh = createFakeGladys();
  const states = Object.fromEntries(
    buildStates(fresh, inst).map((s) => [s.device_feature_external_id, s.state]),
  );
  const panel = fresh.externalIds('panel', 'SV-1001');
  assert.equal(states[panel.feature('armed')], 0);
  assert.equal(states[panel.feature('home')], 1);
  assert.equal(states[fresh.externalIds('zone', 'z1').feature('state')], 1);
  assert.equal(states[fresh.externalIds('zone', 'z2').feature('battery-low')], 1);
});

test('events fire once per transition and never on the first read', () => {
  const before = installation();
  const after = installation((raw) => {
    raw.panel.mode = 'armed';
    raw.panel.alarm = true;
    raw.zones[1].triggered = true;
    raw.zones[2].tamper = true;
    return raw;
  });
  assert.deepEqual(detectEvents(gladys, undefined, after), []);
  const events = detectEvents(gladys, before, after);
  assert.deepEqual(events.map((e) => e.key).sort(), [
    'alarm_triggered',
    'mode_changed',
    'tamper_detected',
    'zone_triggered',
  ]);
  const alarm = events.find((e) => e.key === 'alarm_triggered');
  assert.equal(alarm.data.zone, 'Front door');
  assert.deepEqual(detectEvents(gladys, after, after), [], 'no change, no event');
});

test('publishInstallation publishes states then fires the events', async () => {
  const fresh = createFakeGladys();
  const before = installation();
  const after = installation((raw) => {
    raw.panel.alarm = true;
    return raw;
  });
  await publishInstallation(fresh, before, after);
  assert.ok(fresh.fake.states.length > 0);
  assert.deepEqual(
    fresh.fake.sceneEvents.map((e) => e.key),
    ['alarm_triggered'],
  );
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const poll = createPoller();
  const config = { poll_frequency: 300 };
  let reads = 0;
  const read = async () => {
    reads += 1;
  };
  assert.equal(await poll(config, read), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await poll(config, read), false, `skipped at ${minute} min`);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await poll(config, read), true);
  assert.equal(reads, 2);
});

test('a failed read is retried at the next poll', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const poll = createPoller();
  const config = { poll_frequency: 300 };
  await assert.rejects(
    poll(config, async () => {
      throw new Error('cloud down');
    }),
    /cloud down/,
  );
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await poll(config, async () => {}), true);
});
