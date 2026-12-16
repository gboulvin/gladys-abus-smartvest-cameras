// -----------------------------------------------------------------------------
// ABUS Smartvest cloud client.
//
// ABUS publishes no documentation of its cloud API. This client talks to a
// small, JSON/Bearer-token contract (see docs/en.md) and keeps ALL knowledge
// of the wire format here: the rest of the code only sees the normalized
// installation returned by `getInstallation()`. If the real API differs, only
// `normalizeInstallation` and the paths below change.
//
// The fetch function is injected so tests never touch the network. Never log
// the password nor the token.
// -----------------------------------------------------------------------------

export const ALARM_MODES = { DISARMED: 'disarmed', HOME: 'home', ARMED: 'armed' };
const MODE_VALUES = Object.values(ALARM_MODES);

export const ZONE_KINDS = { MOTION: 'motion', OPENING: 'opening', SMOKE: 'smoke', OTHER: 'other' };

const REQUEST_TIMEOUT_MS = 10_000;

export class AbusApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AbusApiError';
    this.status = status;
  }
}

const asKind = (value) => (Object.values(ZONE_KINDS).includes(value) ? value : ZONE_KINDS.OTHER);

/**
 * Turn the cloud payload into the shape the integration works with. Ids are
 * strings (the platform ids of the devices: they end up in external ids).
 */
export function normalizeInstallation(raw) {
  if (!raw || !raw.panel || !raw.panel.id) {
    throw new AbusApiError('Unexpected installation payload', 0);
  }
  const mode = MODE_VALUES.includes(raw.panel.mode) ? raw.panel.mode : ALARM_MODES.DISARMED;
  return {
    panel: {
      id: String(raw.panel.id),
      name: String(raw.panel.name ?? 'Smartvest'),
      mode,
      alarm: Boolean(raw.panel.alarm),
      tamper: Boolean(raw.panel.tamper),
      online: raw.panel.online !== false,
    },
    zones: (raw.zones ?? []).map((zone) => ({
      id: String(zone.id),
      name: String(zone.name ?? `Zone ${zone.id}`),
      kind: asKind(zone.kind),
      triggered: Boolean(zone.triggered),
      tamper: Boolean(zone.tamper),
      battery_low: Boolean(zone.battery_low),
    })),
    cameras: (raw.cameras ?? []).map((camera) => ({
      id: String(camera.id),
      name: String(camera.name ?? `Camera ${camera.id}`),
    })),
  };
}

export class AbusClient {
  #token = null;

  constructor({ apiUrl, email, password, fetchImpl = globalThis.fetch }) {
    this.apiUrl = apiUrl;
    this.email = email;
    this.password = password;
    this.fetch = fetchImpl;
  }

  async #send(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (auth) {
      headers.Authorization = `Bearer ${this.#token}`;
    }
    return this.fetch(`${this.apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  }

  async login() {
    const response = await this.#send('/login', {
      method: 'POST',
      body: { email: this.email, password: this.password },
      auth: false,
    });
    if (!response.ok) {
      throw new AbusApiError(
        response.status === 401 || response.status === 403
          ? 'ABUS login refused: check the e-mail and the password'
          : `ABUS login failed (HTTP ${response.status})`,
        response.status,
      );
    }
    const { token } = await response.json();
    if (!token) {
      throw new AbusApiError('ABUS login returned no token', 0);
    }
    this.#token = token;
  }

  // Authenticated request: logs in on demand and once more when the token
  // expired (401).
  async #authed(path, options) {
    if (!this.#token) {
      await this.login();
    }
    let response = await this.#send(path, options);
    if (response.status === 401) {
      await this.login();
      response = await this.#send(path, options);
    }
    if (!response.ok) {
      throw new AbusApiError(
        `ABUS request ${path} failed (HTTP ${response.status})`,
        response.status,
      );
    }
    return response;
  }

  async getInstallation() {
    const response = await this.#authed('/installation');
    return normalizeInstallation(await response.json());
  }

  async setMode(mode) {
    if (!MODE_VALUES.includes(mode)) {
      throw new Error(`Unknown alarm mode: ${mode}`);
    }
    await this.#authed('/panel/mode', { method: 'PUT', body: { mode } });
  }

  /** One JPEG frame of a camera, as the `image/jpg;base64,...` SDK string. */
  async getSnapshot(cameraId) {
    const response = await this.#authed(`/cameras/${encodeURIComponent(cameraId)}/snapshot`);
    const bytes = Buffer.from(await response.arrayBuffer());
    return `image/jpg;base64,${bytes.toString('base64')}`;
  }
}
