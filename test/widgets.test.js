import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Service } from '../src/service.js';
import { WIDGETS, SECURITY_STATUS_WIDGET, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeCloud, CONFIG } from './helpers.js';

const widget = WIDGETS[SECURITY_STATUS_WIDGET];

function setup(config = CONFIG) {
  const gladys = createFakeGladys();
  const cloud = createFakeCloud();
  const service = new Service(gladys, { fetchImpl: (url, init) => cloud.fetch(url, init) });
  service.configure(normalizeConfig(config));
  return { gladys, cloud, service };
}

test('the content is valid and shows the mode, the alarm and the zones', async () => {
  const { cloud, service } = setup();
  cloud.raw.zones[1].triggered = true;
  const content = await widget.get(service);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.length, 3);
  assert.equal(status.items[2].value, 'Front door');
});

test('an alarm in progress is shown in danger color', async () => {
  const { cloud, service } = setup();
  cloud.raw.panel.alarm = true;
  const content = await widget.get(service);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[1].color, 'danger');
});

test('without an account the widget asks for it', async () => {
  const { service } = setup({});
  const content = await widget.get(service);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('an unreachable cloud is shown, not thrown', async () => {
  const { cloud, service } = setup();
  cloud.rejectLogin = true;
  const content = await widget.get(service);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items[0].color, 'danger');
});

test('every button is handled and answers a short toast', async () => {
  const { cloud, service } = setup();
  const content = await widget.get(service);
  const buttons = content.components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 3);
  for (const { action } of buttons) {
    const message = await widget.action(service, { actionKey: action.key });
    assert.ok(message.en && message.en.length <= 200);
  }
  assert.equal(cloud.raw.panel.mode, 'disarmed', 'the last button disarms');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { service } = setup();
  await assert.rejects(widget.action(service, { actionKey: 'nope' }), /Unknown widget action/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
