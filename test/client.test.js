import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AbusClient, AbusApiError, normalizeInstallation } from '../src/client.js';
import { createFakeCloud, CONFIG } from './helpers.js';

const clientFor = (cloud) =>
  new AbusClient({
    apiUrl: CONFIG.api_url,
    email: CONFIG.email,
    password: CONFIG.password,
    fetchImpl: (url, init) => cloud.fetch(url, init),
  });

test('the installation is normalized with string ids and safe defaults', async () => {
  const installation = await clientFor(createFakeCloud()).getInstallation();
  assert.equal(installation.panel.id, 'SV-1001');
  assert.equal(installation.panel.mode, 'disarmed');
  assert.equal(installation.zones.length, 3);
  assert.equal(installation.zones[1].battery_low, true);
  assert.equal(installation.zones[0].battery_low, false);
});

test('an unknown mode or zone kind falls back instead of leaking', () => {
  const installation = normalizeInstallation({
    panel: { id: 1, mode: 'weird' },
    zones: [{ id: 2, kind: 'laser' }],
  });
  assert.equal(installation.panel.mode, 'disarmed');
  assert.equal(installation.zones[0].kind, 'other');
  assert.throws(() => normalizeInstallation({}), AbusApiError);
});

test('the client logs in once, then reuses the token', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await client.getInstallation();
  await client.getInstallation();
  assert.equal(cloud.tokens, 1);
});

test('an expired token triggers one new login and a retry', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await client.getInstallation();
  cloud.expireToken = true;
  await client.getInstallation();
  assert.equal(cloud.tokens, 2);
});

test('a refused login explains it and never echoes the password', async () => {
  const cloud = createFakeCloud();
  cloud.rejectLogin = true;
  await assert.rejects(clientFor(cloud).getInstallation(), (err) => {
    assert.match(err.message, /check the e-mail and the password/);
    assert.ok(!err.message.includes(CONFIG.password));
    return true;
  });
});

test('setMode sends the mode and refuses an unknown one', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await client.setMode('armed');
  assert.equal(cloud.raw.panel.mode, 'armed');
  await assert.rejects(client.setMode('party'), /Unknown alarm mode/);
});

test('getSnapshot returns the SDK image format', async () => {
  const image = await clientFor(createFakeCloud()).getSnapshot('c1');
  assert.equal(
    image,
    `image/jpg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`,
  );
});
