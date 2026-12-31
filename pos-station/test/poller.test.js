'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Poller } = require('../src/core/poller');
const { ApiError, normalizeServerUrl, pair, Api } = require('../src/core/api');
const { load, save, served, printerFor, jobKey } = require('../src/core/config');
const fs = require('fs');
const os = require('os');
const path = require('path');

const fakeApi = (waiting = [], over = {}) => {
  const calls = [];
  return Object.assign({
    calls,
    jobs: async (serves) => { calls.push(['jobs', serves]); return { waiting }; },
    claim: async (id) => { calls.push(['claim', id]); return { id, html: '<p>x</p>' }; },
    printed: async (id) => { calls.push(['printed', id]); },
    failed: async (id, why) => { calls.push(['failed', id, why]); },
  }, over);
};
const make = (api, print, serves = () => ['none']) => new Poller({ api, print, serves, setTimer: () => 0, clearTimer: () => undefined });

test('a waiting ticket is taken, printed and reported printed', async () => {
  const api = fakeApi([{ id: 7 }]); const printedJobs = [];
  await make(api, async job => { printedJobs.push(job.id); }).tick();
  assert.deepStrictEqual(printedJobs, [7]);
  assert.deepStrictEqual(api.calls.map(c => c[0]), ['jobs', 'claim', 'printed']);
});

test('a printer error marks the ticket failed with the reason and the loop goes on', async () => {
  const api = fakeApi([{ id: 1 }, { id: 2 }]); const order = [];
  await make(api, async job => { order.push(job.id); if (job.id === 1) throw new Error('Out of paper'); }).tick();
  assert.deepStrictEqual(order, [1, 2]);
  assert.deepStrictEqual(api.calls.filter(c => c[0] === 'failed'), [['failed', 1, 'Out of paper']]);
  assert.ok(api.calls.some(c => c[0] === 'printed' && c[1] === 2));
});

test('a ticket another helper took first is skipped quietly', async () => {
  const api = fakeApi([{ id: 3 }], { claim: async () => { throw new ApiError(409, 'taken'); } }); let printed = 0;
  await make(api, async () => { printed++; }).tick();
  assert.strictEqual(printed, 0);
});

test('the helper asks only for the kitchens it has a printer for', async () => {
  const api = fakeApi(); await make(api, async () => undefined, () => ['none', '4']).tick();
  assert.deepStrictEqual(api.calls[0], ['jobs', ['none', '4']]);
});

test('with no printer set up it takes nothing', async () => {
  const api = fakeApi([{ id: 9 }]); await make(api, async () => assert.fail('no printing'), () => []).tick();
  assert.ok(!api.calls.some(c => c[0] === 'claim'));
});

test('losing the connection backs off and reports offline; a removed helper reports unlinked and stops', async () => {
  const states = []; const timers = [];
  const down = new Poller({ api: fakeApi([], { jobs: async () => { throw new ApiError(0, 'Cannot reach the server', 'offline'); } }), print: async () => undefined, serves: () => ['none'], intervalMs: 1000, setTimer: (fn, ms) => { timers.push(ms); return 1; }, clearTimer: () => undefined });
  down.on('state', s => states.push(s.state)); down.running = true;
  await down.run(); await down.run();
  assert.deepStrictEqual(states, ['offline']);
  assert.ok(timers[1] > timers[0]);

  const gone = new Poller({ api: fakeApi([], { jobs: async () => { throw new ApiError(401, 'not linked'); } }), print: async () => undefined, serves: () => ['none'], setTimer: () => 1, clearTimer: () => undefined });
  const seen = []; gone.on('state', s => seen.push(s.state)); gone.running = true;
  await gone.run();
  assert.deepStrictEqual(seen, ['unlinked']);
  assert.strictEqual(gone.running, false);
});

test('a "printed" report that fails on the network is retried', async () => {
  let tries = 0;
  const api = fakeApi([{ id: 5 }], { printed: async () => { tries++; if (tries < 3) throw new ApiError(0, 'offline'); } });
  const p = new Poller({ api, print: async () => undefined, serves: () => ['none'], setTimer: (fn) => { fn(); return 1; }, clearTimer: () => undefined });
  await p.tick();
  assert.strictEqual(tries, 3);
});

test('server addresses are tidied and plain http is only allowed on a local network', () => {
  assert.strictEqual(normalizeServerUrl('pos.example.com/'), 'https://pos.example.com');
  assert.strictEqual(normalizeServerUrl('http://192.168.1.5:3000'), 'http://192.168.1.5:3000');
  assert.throws(() => normalizeServerUrl('http://pos.example.com'));
  assert.strictEqual(normalizeServerUrl('192.168.1.46:4000'), 'http://192.168.1.46:4000');   // no http:// typed on the restaurant's own network
  assert.strictEqual(normalizeServerUrl('restaurant.local:4000'), 'http://restaurant.local:4000');
  assert.strictEqual(normalizeServerUrl('http://restaurant'), 'http://restaurant');
  assert.throws(() => normalizeServerUrl(''));
});

test('pairing sends the digits of the code and returns the device key', async () => {
  let sent;
  const fetchImpl = async (url, opts) => { sent = { url, body: JSON.parse(opts.body) }; return { ok: true, status: 200, json: async () => ({ device_key: 'id.secret', restaurant: { name: 'Cafe' } }) }; };
  const r = await pair({ serverUrl: 'pos.example.com', code: '123 456', deviceName: 'Kitchen PC', fetchImpl });
  assert.strictEqual(sent.url, 'https://pos.example.com/api/auth/device/pair-helper');
  assert.deepStrictEqual(sent.body, { code: '123456', device_name: 'Kitchen PC' });
  assert.deepStrictEqual([r.deviceKey, r.restaurant.name], ['id.secret', 'Cafe']);
});

test('calls carry the device key as a cookie and server errors become ApiError', async () => {
  let cookie;
  const ok = new Api({ serverUrl: 'https://x', deviceKey: 'id.secret', fetchImpl: async (u, o) => { cookie = o.headers.cookie; return { ok: true, status: 200, json: async () => ({ waiting: [] }) }; } });
  await ok.jobs(['none', '3']);
  assert.strictEqual(cookie, 'pos_device=id.secret');
  const bad = new Api({ serverUrl: 'https://x', deviceKey: 'k', fetchImpl: async () => ({ ok: false, status: 409, json: async () => ({ error: 'taken' }) }) });
  await assert.rejects(() => bad.claim(1), e => e.status === 409 && e.message === 'taken');
  const down = new Api({ serverUrl: 'https://x', deviceKey: 'k', fetchImpl: async () => { throw new Error('ECONNREFUSED'); } });
  await assert.rejects(() => down.jobs(), e => e.status === 0 && e.code === 'offline');
});

test('settings are saved whole, and a kitchen is served only once its printer is chosen', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'helper-')), 'config.json');
  assert.deepStrictEqual(load(file).printers, {});
  const cfg = { ...load(file), printers: { none: { mode: 'windows', name: 'XP-80' }, 4: { mode: 'network', host: '' }, 5: { mode: 'network', host: '192.168.1.50' } } };
  save(file, cfg);
  const back = load(file);
  assert.deepStrictEqual(served(back).sort(), ['5', 'none']);
  assert.strictEqual(printerFor(back, 'none').name, 'XP-80');
  assert.strictEqual(printerFor(back, '5').port, 9100);
  assert.strictEqual(printerFor(back, '99'), null);
  assert.deepStrictEqual([{ kind: 'new', kitchen_id: null }, { kind: 'added', kitchen_id: 4 }, { kind: 'bill', kitchen_id: null }].map(jobKey), ['none', '4', 'bill']);
});

test('when the plan does not include the helper it waits and keeps asking, instead of stopping for good', async () => {
  const timers = [];
  const api = fakeApi([], { jobs: async () => { throw new ApiError(403, 'not available', 'feature_disabled'); } });
  const p = new Poller({ api, print: async () => undefined, serves: () => ['none'], setTimer: (fn, ms) => { timers.push(ms); return 1; }, clearTimer: () => undefined });
  const seen = []; p.on('state', s => seen.push(s.state)); p.running = true;
  await p.run();
  assert.deepStrictEqual(seen, ['blocked']);
  assert.strictEqual(p.running, true);
  assert.strictEqual(timers[0], 60000);
});
