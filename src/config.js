// Defaults mirror the `default` values of the manifest `config_schema`
// (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  // ABUS does not publish its cloud API: the base URL is configurable so a
  // user (or a future release) can point the integration at the right one.
  api_url: 'https://smartvest.abus.com/api',
  email: '',
  password: '',
  // Seconds between two reads of the installation. Gladys polls once a
  // minute at most: slower intervals skip polls (see createPoller).
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults and force the types (a form can
 * send numbers as strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    api_url: String(raw.api_url || DEFAULT_CONFIG.api_url).replace(/\/+$/, ''),
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}

export const isConfigured = (config) => Boolean(config.email && config.password);
