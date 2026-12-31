'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Station } = require('../src/server/station');
const support = require('../src/server/machine/support');
const { load, save } = require('../src/core/config');

const IFACES = { 'Wi-Fi': [{ family: 'IPv4', address: '192.168.1.20', internal: false }] };

function make(extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'st-station-'));
  const dirs = { root, data: path.join(root, 'data'), backups: path.join(root, 'backups'), logs: path.join(root, 'logs'), pid: path.join(root, 'pid') };
  const file = path.join(root, 'config.json');
  let cfg = load(file);
  const calls = [];
  const station = new Station({
    located: { ready: true, nodeExe: 'node', adminJs: 'admin.js', serverJs: 'server.js', backendDir: root }, dirs, interfaces: IFACES, log: () => {},
    getCfg: () => cfg, saveCfg: (c) => { cfg = c; save(file, cfg); },
    cliJson: async (tool, args, options) => { calls.push({ tool, args, options }); return (extra.answer || (() => ({})))(args); },
    fw: { status: async () => ({ open: false }), networks: async () => [] }, qr: async (t) => `qr:${t}`, ...extra.opts,
  });
  return { station, calls, dirs, cfg: () => cfg, file };
}

test('the server gets a local, plain-http environment with the tablet address', () => {
  const { station, dirs } = make();
  const env = station.env();
  assert.equal(env.DEPLOYMENT, 'local'); assert.equal(env.DATA_DIR, dirs.data); assert.equal(env.PUBLIC_URL, 'http://192.168.1.20:4000');
  assert.equal(station.url(), 'http://192.168.1.20:4000');
});

test('the owner is made through the server tool with every field, then the list is read again', async () => {
  const { station, calls } = make({ answer: (args) => (args[0] === 'station-status' ? { restaurants: [{ id: 'r1', name: 'Cafe', last_order_at: null }] } : { id: 'r1', name: 'Cafe', email: 'a@b.co' }) });
  const made = await station.createOwner({ restaurant: 'Cafe', adminName: 'Asha', email: 'a@b.co', phone: '9', password: 'pw12345678', adminPin: '2468' });
  assert.equal(made.id, 'r1');
  const call = calls.find(c => c.args[0] === 'create-owner');
  assert.deepEqual(call.args.slice(0, 5), ['create-owner', '--email', 'a@b.co', '--phone', '9']);
  assert.ok(call.args.includes('--stdin'));
  assert.ok(!call.args.some(a => a.includes('pw12345678') || a === '2468'), 'no secret on the command line');
  assert.deepEqual(JSON.parse(call.options.input), { password: 'pw12345678', 'admin-pin': '2468' });
  assert.equal(station.needsOwner(), false);
});

test('a password reset also keeps the password off the command line', async () => {
  const { station, calls } = make();
  await station.resetPassword('a@b.co', 'newpass1234');
  const call = calls.find(c => c.args[0] === 'reset-owner-password');
  assert.ok(!call.args.includes('newpass1234') && call.args.includes('--stdin'));
  assert.deepEqual(JSON.parse(call.options.input), { password: 'newpass1234' });
});

test('before an owner exists the wizard is due; once known it is not', async () => {
  const { station } = make({ answer: () => ({ restaurants: [] }) });
  assert.equal(station.needsOwner(), false);   // not known yet
  await station.refreshRestaurants();
  assert.equal(station.needsOwner(), true);
  assert.equal(station.level(), 'warn');
});

test('the port and the second place are checked before they are saved', async () => {
  const { station, cfg, dirs } = make();
  await assert.rejects(station.configure({ port: '70', copyDir: '' }), /1024 and 65535/);
  await assert.rejects(station.configure({ port: '4000', copyDir: dirs.backups }), /different folder/);
  const r = await station.configure({ port: '4100', copyDir: path.join(dirs.root, 'usb') });
  assert.equal(r.portChanged, true); assert.equal(cfg().station.port, 4100); assert.equal(cfg().station.copyDir, path.join(dirs.root, 'usb'));
});

test('a changed address is noticed and can be accepted', () => {
  const { station, cfg } = make();
  const first = { ...cfg(), station: { ...cfg().station, lastIp: '192.168.1.99' } };
  station.o.saveCfg(first);
  assert.deepEqual(station.addressChange(), { from: '192.168.1.99', to: '192.168.1.20' });
  assert.equal(station.level(), 'warn');
  station.acceptAddress();
  assert.equal(station.addressChange(), null);
});

test('a restore stops the server, puts the copy back for each restaurant in it, and starts the server again', async () => {
  const order = [];
  const { station, dirs } = make({ answer: (args) => { order.push(args[0]); return args[0] === 'station-status' ? { restaurants: [{ id: 'r1', name: 'A' }, { id: 'r2', name: 'B' }] } : {}; } });
  const name = '2026-12-30T03-00-00-000';
  fs.mkdirSync(path.join(dirs.backups, name, 'tenants'), { recursive: true });
  fs.writeFileSync(path.join(dirs.backups, name, 'tenants', 'r1.db'), 'x');
  station.sup = { wanted: true, info: { state: 'running' }, stop: async () => order.push('stop'), start: async () => order.push('start'), on() {} };
  station.start = async () => order.push('start'); station.stop = async () => order.push('stop');
  assert.deepEqual(await station.restore(name), { restored: 1 });
  assert.deepEqual(order.filter(o => o !== 'station-status'), ['stop', 'restore-copy', 'start']);
  await assert.rejects(station.restore('../etc'), /not found/);
});

test('a restore that holds none of the restaurants fails, and the server is still started again', async () => {
  const order = [];
  const { station, dirs } = make({ answer: () => ({ restaurants: [{ id: 'r9', name: 'Z' }] }) });
  const name = '2026-12-30T03-00-00-000';
  fs.mkdirSync(path.join(dirs.backups, name), { recursive: true });
  station.sup = { wanted: true, info: { state: 'running' } };
  station.start = async () => order.push('start'); station.stop = async () => order.push('stop');
  await assert.rejects(station.restore(name), /does not hold/);
  assert.deepEqual(order, ['stop', 'start']);
});

test('the support file holds no keys or passwords', () => {
  const text = support.facts({ version: '2.0.0', cfg: { mode: 'both', station: { port: 4000 }, printers: { bill: {} }, serverUrl: 'http://localhost:4000', deviceKey: 'enc:SECRET', restaurant: { name: 'X' } }, snapshot: { server: { state: 'running' } }, checks: [{ level: 'ok', label: 'A', detail: 'fine' }] });
  assert.ok(!text.includes('SECRET')); assert.ok(text.includes('POS Station 2.0.0')); assert.ok(text.includes('[ok] A: fine'));
});

test('a log tail returns only the end of a big file', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'st-tail-')), 'x.log');
  fs.writeFileSync(f, `${'a'.repeat(1000)}END`);
  assert.equal(support.tail(f, 10).endsWith('END'), true); assert.equal(support.tail(f, 10).length, 10); assert.equal(support.tail(path.join(path.dirname(f), 'none')), '');
});

test('the short address name is checked, saved, and shown with the port left out on 80', async () => {
  const { station, cfg } = make();
  assert.equal(station.nameUrl(), 'http://restaurant.local:4000');
  await assert.rejects(station.setName('my cafe!'), /letters, numbers and dashes/i);
  assert.equal(await station.setName('  Sunrise-Cafe '), 'sunrise-cafe');
  assert.equal(cfg().station.name, 'sunrise-cafe');
  station.o.saveCfg({ ...cfg(), station: { ...cfg().station, port: 80 } });
  assert.equal(station.nameUrl(), 'http://sunrise-cafe.local');
  await station.setName('');
  assert.equal(station.nameUrl(), '');
});

test('when another program holds the port the next free one is used and the owner gets a plain notice', async () => {
  const { station, cfg } = make();
  let started = 0;
  station.start = async () => { started += 1; };
  station.sup = { info: { message: '"nginx.exe" is using port 4000.' } };
  await station.moveToFreePort();
  assert.ok(cfg().station.port > 4000 && cfg().station.port < 4030);
  assert.match(cfg().station.notice, /"nginx.exe" is using port 4000. So the POS now uses port \d+\. Tablets and phones need the new address: http:\/\/restaurant\.local:\d+/);
  assert.equal(started, 1);
  station.clearNotice();
  assert.equal(cfg().station.notice, '');
});
