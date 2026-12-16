// Scene actions: operations a scene author places in a scene. Keys are those
// of the manifest `scene_actions`. `fields` arrive resolved; the returned
// object holds the declared scalar `outputs`; throwing fails this action only.
// Never fire a scene event as a consequence of an action (see Service.refresh).

import { ALARM_MODES } from './client.js';

const MODES = Object.values(ALARM_MODES);

export const SCENE_ACTIONS = {
  async set_alarm_mode(service, { fields }) {
    if (!MODES.includes(fields.mode)) {
      throw new Error(`Unknown alarm mode: ${fields.mode}`);
    }
    const { panel } = await service.setMode(fields.mode);
    return { mode: panel.mode, success: panel.mode === fields.mode };
  },

  async refresh_status(service) {
    const { panel, zones } = await service.refresh();
    return {
      mode: panel.mode,
      alarm: panel.alarm,
      open_zones: zones.filter((zone) => zone.triggered).length,
    };
  },

  async take_snapshot(service, { fields }) {
    await service.publishImage(fields.camera);
    return { captured: true };
  },
};
