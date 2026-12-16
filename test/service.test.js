import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Service, NotConfiguredError } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeCloud, CONFIG } from './helpers.js';

function setup() {
  const gladys = createFakeGladys();
  const cloud = createFakeCloud();
  const service = new Service(gladys, { fetchImpl: (url, init) => cloud.fetch(url, init) });
  service.configure(normalizeConfig(CONFIG));
  return { gladys, cloud, service };
}

test('without an account the service refuses to talk to the cloud', async () => {
  const service = new Service(createFakeGladys());
  service.configure(normalizeConfig());
  assert.equal(service.configured, false);
  await assert.rejects(service.refresh(), NotConfiguredError);
});

test('publishDevices discovers the installation', async () => {
  const { gladys, service } = setup();
  await service.publishDevices();
  assert.equal(gladys.fake.discoveredDevices.length, 5);
});

test('publishDevices publishes nothing without an account', async () => {
  const gladys = createFakeGladys();
  const service = new Service(gladys);
  service.configure(normalizeConfig());
  await service.publishDevices();
  assert.equal(gladys.fake.discoveredDevices.length, 0);
});

test('the Armed switch arms the panel, the Home switch sets the home mode', async () => {
  const { gladys, cloud, service } = setup();
  const panel = gladys.externalIds('panel', 'SV-1001');
  await service.applySwitch({ external_id: panel.feature('armed') }, 1);
  assert.equal(cloud.raw.panel.mode, 'armed');
  await service.applySwitch({ external_id: panel.feature('home') }, 1);
  assert.equal(cloud.raw.panel.mode, 'home');
  await service.applySwitch({ external_id: panel.feature('home') }, 0);
  assert.equal(cloud.raw.panel.mode, 'disarmed');
  assert.equal(gladys.fake.lastState(panel.feature('armed')), 0);
});

test('a read-only feature cannot be commanded', async () => {
  const { gladys, service } = setup();
  const panel = gladys.externalIds('panel', 'SV-1001');
  await assert.rejects(
    service.applySwitch({ external_id: panel.feature('alarm') }, 1),
    /read-only/,
  );
});

test('a mode requested by Gladys fires no scene event (no loop through a scene)', async () => {
  const { gladys, service } = setup();
  await service.refresh();
  await service.setMode('armed');
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a polled change fires its scene event', async () => {
  const { gladys, cloud, service } = setup();
  await service.refresh();
  cloud.raw.panel.mode = 'armed';
  await service.refresh();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['mode_changed'],
  );
});

test('captureImage returns a frame of a known camera only', async () => {
  const { gladys, service } = setup();
  const camera = gladys.externalIds('camera', 'c1').device;
  assert.match(await service.captureImage(camera), /^image\/jpg;base64,/);
  await assert.rejects(
    service.captureImage(gladys.externalIds('zone', 'z1').device),
    /not a camera/,
  );
});

test('a failed read is remembered for the connection status', async () => {
  const { cloud, service } = setup();
  cloud.rejectLogin = true;
  await assert.rejects(service.refresh());
  assert.match(service.lastError, /login refused/);
});
