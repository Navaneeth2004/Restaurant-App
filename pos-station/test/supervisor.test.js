'use strict';
const test = require('node:test');
const assert = require('node:assert');
const net = require('net');
const path = require('path');
const { Supervisor } = require('../src/server/supervisor');
const { portBusy } = require('../src/server/supervisor-probes');

const FAKE = path.join(__dirname, '..', 'fixtures', 'fake-server.js');
const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const until = async (cond, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (cond()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
const make = async (extra = {}, env = {}) => {
  const port = await freePort();
  const lines = [];
  const sup = new Supervisor({ command: process.execPath, args: [FAKE], cwd: __dirname, env: { ...process.env, PORT: String(port), ...env }, port, log: (l) => lines.push(l), backoff: [100, 200, 300], startTimeoutMs: 5000, healthEveryMs: 100, findStale: () => 0, ...extra });
  return { sup, port, lines };
};

test('it starts the server, waits until it answers, and stops it politely', async () => {
  const { sup, lines } = await make();
  await sup.start();
  assert.equal(sup.info.state, 'running');
  assert.ok(lines.includes('fake server up'));
  await sup.stop();
  assert.equal(sup.info.state, 'stopped');
});

test('a crashed server is started again, and the restarts are counted', async () => {
  const { sup } = await make({}, { CRASH_AFTER_MS: '400' });
  await sup.start();
  assert.ok(await until(() => sup.info.restarts >= 1), 'it crashed');
  assert.ok(await until(() => sup.info.state === 'running' && sup.info.restarts >= 1), 'and came back');
  await sup.stop();
});

test('a server that never answers is stopped and tried again', async () => {
  const { sup } = await make({ isHealthy: async () => false, startTimeoutMs: 500, backoff: [50] });
  await sup.start();
  assert.ok(await until(() => sup.info.restarts >= 1), 'gave up on the first try');
  await sup.stop();
});

test('a port used by another program is reported, not fought over', async () => {
  const port = await freePort();
  const holder = net.createServer().listen(port, '0.0.0.0');
  await new Promise(r => holder.once('listening', r));
  const sup = new Supervisor({ command: process.execPath, args: [FAKE], cwd: __dirname, env: process.env, port, findStale: () => 0, retryMs: 0, findHolder: async () => ({ pid: 7, name: 'nginx.exe', command: 'nginx -g daemon' }) });
  await sup.start();
  assert.equal(sup.info.state, 'blocked');
  assert.match(sup.info.message, new RegExp(`"nginx.exe" is using port ${port}`));
  assert.equal(await portBusy(port), true);
  holder.close();
});

test('an older server of ours is stopped first; nothing else is touched', async () => {
  const killed = [];
  const { sup } = await make({ findStale: () => 4242, kill: (pid) => killed.push(pid) });
  await sup.start();
  assert.deepEqual(killed, [4242]);
  await sup.stop();
});

test('stop() during a restart wait does not bring the server back', async () => {
  const { sup } = await make({ backoff: [300] }, { CRASH_AFTER_MS: '200' });
  await sup.start();
  assert.ok(await until(() => sup.info.state === 'crashed'));
  await sup.stop();
  await new Promise(r => setTimeout(r, 600));
  assert.equal(sup.info.state, 'stopped');
});

test('a port that is only held for a moment is waited for, not reported', async () => {
  const { sup } = await make({ retryMs: 0 });
  let looks = 0;
  sup.isBusy = async () => { looks += 1; return looks < 3; };
  await sup.start();
  assert.equal(sup.info.state, 'running');
  await sup.stop();
});

test('an older server of this same install holding the port is stopped, and another program\'s is not', async () => {
  const killed = [];
  let busy = true;
  const { sup } = await make({ retryMs: 0, ours: 'C:\\POS\\server\\backend\\server.js', kill: (pid) => { killed.push(pid); busy = false; }, findHolder: async () => ({ pid: 123, name: 'node.exe', command: '"node.exe" "c:\\pos\\server\\backend\\server.js"' }) });
  sup.isBusy = async () => busy;
  await sup.start();
  assert.deepEqual(killed, [123]);
  assert.equal(sup.info.state, 'running');
  await sup.stop();
  const other = await make({ retryMs: 0, ours: 'C:\\POS\\server\\backend\\server.js', kill: (pid) => killed.push(pid), findHolder: async () => ({ pid: 456, name: 'node.exe', command: 'node my-own-app.js' }) });
  other.sup.isBusy = async () => true;
  await other.sup.start();
  assert.equal(other.sup.info.state, 'blocked');
  assert.deepEqual(killed, [123], 'somebody else\'s program is never stopped');
});
