'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildEnv, validPort } = require('../src/server/env');
const network = require('../src/server/machine/network');
const firewall = require('../src/server/machine/firewall');
const backups = require('../src/server/machine/backups');
const checks = require('../src/server/checks');
const { modeOf, runsServer, prints, load, STATION_DEFAULTS } = require('../src/core/config');
const { locate, dataPaths } = require('../src/server/machine/paths');

test('the server environment is local, plain http, closed to sign-ups, and ignores stray settings', () => {
  const env = buildEnv({ port: 4100, dataDir: 'D', backupDir: 'B', copyDir: 'C', backupHour: 2, publicUrl: 'http://192.168.1.5:4100' }, { PATH: 'x', SMTP_HOST: 'evil', ELECTRON_RUN_AS_NODE: '1', PORT: '1' });
  assert.equal(env.DEPLOYMENT, 'local'); assert.equal(env.COOKIE_SECURE, 'false'); assert.equal(env.ALLOW_REGISTRATION, 'false');
  assert.equal(env.PORT, '4100'); assert.equal(env.BACKUP_COPY_DIR, 'C'); assert.equal(env.PATH, 'x');
  assert.equal(env.SMTP_HOST, undefined); assert.equal(env.ELECTRON_RUN_AS_NODE, undefined);
  assert.equal(buildEnv({ port: 4000, dataDir: 'D', backupDir: 'B' }, {}).BACKUP_COPY_DIR, undefined);
});
test('ports', () => { assert.equal(validPort('4000'), 4000); assert.equal(validPort(80), 80); assert.equal(validPort(70), null); assert.equal(validPort(1023), null); assert.equal(validPort('abc'), null); assert.equal(validPort(70000), null); });

test('the best address is a real adapter on a home or office range', () => {
  const ifaces = {
    'vEthernet (WSL)': [{ family: 'IPv4', address: '172.20.0.1', internal: false }],
    Loopback: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
    'Wi-Fi': [{ family: 'IPv4', address: '192.168.1.20', internal: false }, { family: 'IPv6', address: 'fe80::1', internal: false }],
    Ethernet: [{ family: 'IPv4', address: '10.0.0.7', internal: false }],
    Public: [{ family: 'IPv4', address: '8.8.8.8', internal: false }],
  };
  assert.deepEqual(network.lanAddresses(ifaces).map(a => a.address), ['192.168.1.20', '10.0.0.7']);
  assert.equal(network.primary(ifaces), '192.168.1.20');
  assert.equal(network.primary({}), '');
  assert.equal(network.urlFor('192.168.1.20', 4000), 'http://192.168.1.20:4000');
  assert.equal(network.urlFor('', 4000), '');
});

const shown = 'Rule Name: x\nEnabled:                               Yes\nDirection:                            In\nAction:                               Allow\n';
test('the firewall status reads netsh, and the old bat file rule still counts on port 4000', async () => {
  const run = async (_f, args) => (args[args.length - 1] === `name=${firewall.ruleName(4000)}` ? { code: 1, stdout: 'No rules match', stderr: '' } : { code: 0, stdout: shown, stderr: '' });
  assert.equal((await firewall.status(4000, run)).open, true);
  assert.equal((await firewall.status(4100, run)).open, true);
  const none = async () => ({ code: 1, stdout: '', stderr: '' });
  assert.equal((await firewall.status(4100, none)).open, false);
  const disabled = async () => ({ code: 0, stdout: shown.replace('Yes', 'No'), stderr: '' });
  assert.equal((await firewall.status(4100, disabled)).open, false);
});
test('opening the firewall asks for administrator rights and checks that it worked', async () => {
  const calls = [];
  let opened = false;
  const run = async (file, args) => {
    calls.push([file, args]);
    if (file === 'powershell') { opened = true; return { code: 0, stdout: '', stderr: '' }; }
    return opened ? { code: 0, stdout: shown, stderr: '' } : { code: 1, stdout: '', stderr: '' };
  };
  assert.equal((await firewall.open(4000, run)).open, true);
  const ps = calls.find(c => c[0] === 'powershell');
  assert.match(ps[1].join(' '), /RunAs/);
  const encoded = ps[1].join(' ').match(/'([A-Za-z0-9+/=]{20,})'/)[1];
  const script = Buffer.from(encoded, 'base64').toString('utf16le');
  assert.match(script, /localport=4000 profile=private,domain/);
  assert.match(script, /delete rule name="Restaurant POS - Port 4000"/);
  await assert.rejects(firewall.open(4000, async () => ({ code: 1, stdout: '', stderr: '' })), /not changed/);
  await assert.rejects(firewall.open('4000; calc', run), /not a number/);
});
test('a Public network is reported', async () => {
  const run = async () => ({ code: 0, stdout: '[{"Name":"Cafe wifi","NetworkCategory":0,"InterfaceIndex":7},{"Name":"Lan","NetworkCategory":1,"InterfaceIndex":9}]', stderr: '' });
  assert.deepEqual(await firewall.networks(run), [{ name: 'Cafe wifi', category: 'Public', index: 7 }, { name: 'Lan', category: 'Private', index: 9 }]);
  assert.deepEqual(await firewall.networks(async () => ({ code: 1, stdout: '', stderr: '' })), []);
});

test('backups: only finished copies count, newest first, with age and disk space', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-b-'));
  assert.equal(backups.status(dir).count, 0); assert.equal(backups.status(dir).stale, true);
  for (const n of ['2026-12-29T03-00-00-000', '2026-12-30T03-00-00-000', '2026-12-31T03-00-00-000.partial', 'notes']) { fs.mkdirSync(path.join(dir, n)); fs.writeFileSync(path.join(dir, n, 'accounts.db'), 'x'); }
  assert.deepEqual(backups.list(dir).map(c => c.name), ['2026-12-30T03-00-00-000', '2026-12-29T03-00-00-000']);
  const s = backups.status(dir);
  assert.equal(s.count, 2); assert.equal(s.stale, false); assert.ok(s.freeGb > 0);
  assert.equal(backups.status(dir, Date.now() + 40 * 3600000).stale, true);
  assert.equal(backups.secondPlace('', 0), null);
  assert.equal(backups.secondPlace(path.join(dir, 'gone')).missing, true);
  assert.equal(backups.secondPlace(dir).missing, false);
});

test('the setup check says what is wrong and how to fix it', () => {
  const base = { paths: { ready: true }, dataPaths: { data: path.join(os.tmpdir(), 'st-data') }, settings: { port: 4000 }, supervisor: { state: 'running', message: '' },
    firewall: { open: true }, networks: [], addresses: [{ address: '192.168.1.5' }], backup: { count: 1, stale: false, ageHours: 3, lowDisk: false, freeGb: 50 }, second: { dir: 'E:\\', missing: false, stale: false } };
  const levels = (o) => Object.fromEntries(checks.evaluate({ ...base, ...o }).map(c => [c.id, c.level]));
  assert.ok(Object.values(levels({})).every(l => l === 'ok'));
  assert.equal(levels({ firewall: { open: false } }).firewall, 'warn');
  assert.equal(levels({ networks: [{ name: 'W', category: 'Public' }] }).network, 'warn');
  assert.equal(levels({ addresses: [] }).address, 'bad');
  assert.equal(levels({ supervisor: { state: 'blocked', message: 'port' } }).server, 'bad');
  assert.equal(levels({ backup: { ...base.backup, count: 0 } }).backup, 'warn');
  assert.equal(levels({ backup: { ...base.backup, lowDisk: true } }).disk, 'warn');
  assert.equal(levels({ second: null }).second, 'warn');
  assert.equal(levels({ second: { dir: 'E:\\', missing: true } }).second, 'warn');
  assert.equal(levels({ paths: { ready: false } }).files, 'bad');
});

test('an existing helper keeps working: no saved mode means printers-only', () => {
  assert.equal(modeOf({ mode: '', serverUrl: 'https://x', deviceKey: 'k' }), 'helper');
  assert.equal(modeOf({ mode: '', serverUrl: '', deviceKey: '' }), '');
  assert.equal(runsServer({ mode: 'both' }), true); assert.equal(runsServer({ mode: 'helper' }), false);
  assert.equal(prints({ mode: 'server' }), false); assert.equal(prints({ mode: 'both' }), true);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'st-c-')), 'config.json');
  fs.writeFileSync(file, JSON.stringify({ serverUrl: 'https://x', deviceKey: 'enc:abc', printers: { none: { mode: 'windows', name: 'P' } } }));
  const cfg = load(file);
  assert.equal(cfg.deviceKey, 'enc:abc'); assert.deepEqual(cfg.station, STATION_DEFAULTS);
});

test('paths: installed under resources, data outside the program folder', () => {
  const l = locate({ packaged: true, resourcesPath: 'C:\\app\\resources', devRoot: 'x' });
  assert.equal(l.nodeExe, path.join('C:\\app\\resources', 'server', 'node.exe')); assert.equal(l.ready, false);
  const d = dataPaths('C:\\ProgramData');
  assert.equal(d.data, path.join('C:\\ProgramData', 'POS Station', 'data'));
});

test('the server tool gets its secrets on stdin, and a tool that ends early does not crash the app', async () => {
  const cli = require('../src/server/cli');
  const script = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'st-cli-')), 'tool.js');
  fs.writeFileSync(script, "let t=''; process.stdin.on('data',d=>t+=d).on('end',()=>console.log(JSON.stringify({ got: t, argv: process.argv.slice(2) })));");
  const out = await cli.json({ nodeExe: process.execPath, adminJs: script, cwd: os.tmpdir(), env: process.env }, ['x', '--stdin'], { input: '{"password":"s3cret"}' });
  assert.equal(out.got, '{"password":"s3cret"}'); assert.deepEqual(out.argv, ['x', '--stdin']);
  const early = path.join(path.dirname(script), 'early.js');
  fs.writeFileSync(early, "console.error('nope'); process.exit(2);");
  await assert.rejects(cli.json({ nodeExe: process.execPath, adminJs: early, cwd: os.tmpdir(), env: process.env }, [], { input: 'x'.repeat(200000) }), /nope/);
});

/** What the elevated PowerShell was asked to run (it is passed as a base64 script). */
const asked = (calls) => calls.filter(c => /EncodedCommand/.test(c[1][c[1].length - 1])).map(c => Buffer.from(/'([A-Za-z0-9+/=]+)'\s*}/.exec(c[1][c[1].length - 1])[1], 'base64').toString('utf16le'));

test('allowing tablets also makes a Public Wi-Fi Private, in the same Windows prompt, using only the interface number', async () => {
  const calls = [];
  const run = async (file, args) => { calls.push([file, args]); return { code: 0, stdout: shown, stderr: '' }; };
  await firewall.open(4000, run, [{ name: 'x"; calc; "', category: 'Public', index: 7 }, { name: 'Lan', category: 'Private', index: 9 }]);
  const script = asked(calls)[0];
  assert.match(script, /Set-NetConnectionProfile -InterfaceIndex 7 -NetworkCategory Private/);
  assert.ok(!/calc|Lan|-InterfaceIndex 9/.test(script), 'no name goes into the script, and a Private network is left alone');
});

test('"Make it Private" changes only the Public networks, and says so when Windows refused', async () => {
  const list = [{ name: 'Cafe wifi', category: 'Public', index: 7 }];
  let category = 0;
  const run = async (_f, args) => (/Get-NetConnectionProfile/.test(args[args.length - 1]) ? { code: 0, stdout: `[{"Name":"Cafe wifi","NetworkCategory":${category},"InterfaceIndex":7}]`, stderr: '' } : { code: 0, stdout: shown, stderr: '' });
  await assert.rejects(firewall.makePrivate(list, 4000, run), /not changed/);
  category = 1;
  assert.equal((await firewall.makePrivate(list, 4000, run))[0].category, 'Private');
  assert.deepEqual(await firewall.makePrivate([{ name: 'Lan', category: 'Private', index: 9 }], 4000, run), [{ name: 'Lan', category: 'Private', index: 9 }]);
});

test('a job that never finishes is stopped with a plain message', async () => {
  const { withTimeout } = require('../src/core/with-timeout');
  await assert.rejects(withTimeout(new Promise(() => {}), 20, 'The printer did not answer in time.'), /did not answer in time/);
  assert.equal(await withTimeout(Promise.resolve('ok'), 1000, 'late'), 'ok');
});

test('a program rule left by another install folder does not count as open', async () => {
  const rule = (program) => `Enabled:  Yes\nDirection:  In\nAction:  Allow\nProgram:  ${program}\n`;
  const only = (program) => async (_f, args) => (args[args.length - 1] === 'name=Restaurant POS - Server program' ? { code: 0, stdout: rule(program), stderr: '' } : { code: 1, stdout: 'No rules match', stderr: '' });
  assert.equal((await firewall.status(4500, only('C:\\Apps\\new\\node.exe'), 'C:\\Apps\\new\\node.exe')).open, true);
  assert.equal((await firewall.status(4500, only('C:\\Apps\\old\\node.exe'), 'C:\\Apps\\new\\node.exe')).open, false);
});
