// -----------------------------------------------------------------------------
// The running service: one ABUS client, the last installation read, and the
// operations every Gladys surface (devices, actions, scenes, widgets) shares.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { AbusClient } from './client.js';
import { isConfigured } from './config.js';
import {
  FEATURES,
  DEVICE_TYPES,
  buildDiscoveredDevices,
  findTarget,
  publishInstallation,
} from './devices/index.js';

const logger = createLogger({ name: 'service' });

// Gladys refuses a camera image above 150 KB.
const MAX_IMAGE_BASE64_LENGTH = 150 * 1024;

export class NotConfiguredError extends Error {
  constructor() {
    super('Set the ABUS e-mail and password in the integration configuration.');
    this.name = 'NotConfiguredError';
  }
}

export class Service {
  /** Last installation read from the cloud (undefined until the first read). */
  installation;
  /** Last read error message, for the dashboard widget. */
  lastError = null;

  constructor(gladys, { fetchImpl } = {}) {
    this.gladys = gladys;
    this.fetchImpl = fetchImpl;
    this.client = null;
  }

  /** (Re)build the client from the configuration. */
  configure(config) {
    this.client = isConfigured(config)
      ? new AbusClient({
          apiUrl: config.api_url,
          email: config.email,
          password: config.password,
          fetchImpl: this.fetchImpl,
        })
      : null;
    this.installation = undefined;
  }

  get configured() {
    return this.client !== null;
  }

  #requireClient() {
    if (!this.client) {
      throw new NotConfiguredError();
    }
    return this.client;
  }

  /**
   * Read the installation, publish its states and the scene events it
   * implies. `silent` skips the events: a change the integration itself just
   * asked for is not "something that happened" (never loop through a scene).
   */
  async refresh({ silent = false } = {}) {
    const client = this.#requireClient();
    try {
      const current = await client.getInstallation();
      const previous = silent ? current : this.installation;
      this.installation = current;
      this.lastError = null;
      await publishInstallation(this.gladys, previous, current);
      return current;
    } catch (err) {
      this.lastError = err.message;
      throw err;
    }
  }

  /** Read the installation and publish it as the discoverable devices. */
  async publishDevices() {
    if (!this.configured) {
      await this.gladys.publishDiscoveredDevices([]);
      return;
    }
    const installation = await this.refresh();
    await this.gladys.publishDiscoveredDevices(buildDiscoveredDevices(this.gladys, installation));
  }

  /** Arm, home-arm or disarm the panel, then re-read it. */
  async setMode(mode) {
    await this.#requireClient().setMode(mode);
    logger.info(`Alarm mode set to ${mode}`);
    return this.refresh({ silent: true });
  }

  /** Fresh JPEG of a camera device, as an SDK image string. */
  async captureImage(externalId) {
    const client = this.#requireClient();
    if (!this.installation) {
      await this.refresh({ silent: true });
    }
    const target = findTarget(this.gladys, this.installation, externalId);
    if (target?.type !== DEVICE_TYPES.CAMERA) {
      throw new Error(`${externalId} is not a camera of this installation`);
    }
    const image = await client.getSnapshot(target.item.id);
    if (image.length > MAX_IMAGE_BASE64_LENGTH) {
      throw new Error('The camera image exceeds the 150 KB limit of Gladys');
    }
    return image;
  }

  /** Capture and publish the image of a camera (dashboard camera widget). */
  async publishImage(externalId) {
    await this.gladys.publishCameraImage(externalId, await this.captureImage(externalId));
  }

  /** Command of the panel switches: Armed / Home mode (feature `external_id`). */
  async applySwitch(feature, value) {
    const isOn = Number(value) === 1;
    if (feature.external_id.endsWith(`:${FEATURES.ARMED}`)) {
      return this.setMode(isOn ? 'armed' : 'disarmed');
    }
    if (feature.external_id.endsWith(`:${FEATURES.HOME}`)) {
      return this.setMode(isOn ? 'home' : 'disarmed');
    }
    throw new Error(`Feature ${feature.external_id} is read-only`);
  }
}
