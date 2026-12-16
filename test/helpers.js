// Fake ABUS cloud: a fetch implementation backed by a mutable installation.
export const RAW_INSTALLATION = () => ({
  panel: { id: 'SV-1001', name: 'Smartvest', mode: 'disarmed', alarm: false, tamper: false },
  zones: [
    { id: 'z1', name: 'Hall motion', kind: 'motion' },
    { id: 'z2', name: 'Front door', kind: 'opening', battery_low: true },
    { id: 'z3', name: 'Kitchen smoke', kind: 'smoke' },
  ],
  cameras: [{ id: 'c1', name: 'Entrance camera' }],
});

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

export function createFakeCloud(raw = RAW_INSTALLATION()) {
  const calls = [];
  const cloud = {
    raw,
    calls,
    tokens: 0,
    rejectLogin: false,
    expireToken: false,
    async fetch(url, init) {
      const path = new URL(url).pathname.replace(/^\/api/, '');
      calls.push({ path, method: init.method, body: init.body });
      const json = (data, status = 200) => ({
        ok: status < 400,
        status,
        json: async () => data,
        arrayBuffer: async () => JPEG,
      });
      if (path === '/login') {
        if (cloud.rejectLogin) return json({}, 401);
        cloud.tokens += 1;
        return json({ token: `token-${cloud.tokens}` });
      }
      if (cloud.expireToken) {
        cloud.expireToken = false;
        return json({}, 401);
      }
      if (path === '/installation') return json(raw);
      if (path === '/panel/mode') {
        raw.panel.mode = JSON.parse(init.body).mode;
        return json({});
      }
      if (path.endsWith('/snapshot')) return json({});
      return json({}, 404);
    },
  };
  return cloud;
}

export const CONFIG = {
  email: 'me@example.com',
  password: 'secret',
  api_url: 'https://x.test/api',
};
