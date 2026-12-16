import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, isConfigured } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces types and trims the API url and e-mail', () => {
  const config = normalizeConfig({
    api_url: 'https://x.test/api///',
    email: ' me@example.com ',
    poll_frequency: '120',
  });
  assert.equal(config.api_url, 'https://x.test/api');
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.poll_frequency, 120);
});

test('isConfigured needs both the e-mail and the password', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ email: 'a@b.c' })), false);
  assert.equal(isConfigured(normalizeConfig({ email: 'a@b.c', password: 'x' })), true);
});
