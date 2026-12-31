'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { check, download, compare, baseOf } = require('../src/core/updater');

const bytes = Buffer.from('pretend installer '.repeat(500));
const sha = crypto.createHash('sha256').update(bytes).digest('hex');
const list = { version: '1.1.0', file: 'POS-Station-Setup-1.1.0.exe', sha256: sha, bytes: bytes.length, notes: 'Faster start' };
const serve = (over = {}, file = bytes) => async (url) => (String(url).endsWith('latest.json')
  ? { ok: true, json: async () => ({ ...list, ...over }) }
  : { ok: true, body: new Response(file).body });

test('versions compare by number, not as text', () => {
  assert.ok(compare('1.10.0', '1.9.0') > 0); assert.ok(compare('1.0.0', '1.0.0') === 0); assert.ok(compare('1.0.0', '1.0.1') < 0);
});

test('the update address must be https (or this computer), and an empty one means updates are off', () => {
  assert.equal(baseOf(''), ''); assert.equal(baseOf('https://example.com/pos/'), 'https://example.com/pos');
  assert.equal(baseOf('http://127.0.0.1:8080'), 'http://127.0.0.1:8080');
  assert.throws(() => baseOf('http://example.com'), /https/); assert.throws(() => baseOf('nonsense'), /web address/);
});

test('a newer version is offered, the same or an older one is not', async () => {
  const newer = await check({ fetchImpl: serve(), address: 'https://x.test/u', current: '1.0.0' });
  assert.deepEqual([newer.available, newer.version, newer.notes], [true, '1.1.0', 'Faster start']);
  assert.equal((await check({ fetchImpl: serve(), address: 'https://x.test/u', current: '1.1.0' })).available, false);
  assert.equal((await check({ fetchImpl: serve(), address: 'https://x.test/u', current: '2.0.0' })).available, false);
});

test('a version list that is wrong or missing is refused with a plain message', async () => {
  await assert.rejects(check({ fetchImpl: serve({ file: '../evil.exe' }), address: 'https://x.test', current: '1.0.0' }), /not complete/);
  await assert.rejects(check({ fetchImpl: serve({ sha256: 'abc' }), address: 'https://x.test', current: '1.0.0' }), /not complete/);
  await assert.rejects(check({ fetchImpl: async () => ({ ok: false }), address: 'https://x.test', current: '1.0.0' }), /did not give/);
  await assert.rejects(check({ fetchImpl: async () => { throw new Error('offline'); }, address: 'https://x.test', current: '1.0.0' }), /Could not reach/);
  await assert.rejects(check({ fetchImpl: serve(), address: '', current: '1.0.0' }), /not set up/);
});

test('the installer is kept only when its size and checksum match', async () => {
  const dest = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'station-upd-')), 'setup.exe');
  const seen = []; await download({ fetchImpl: serve(), address: 'https://x.test/u', info: list, dest, onProgress: (n) => seen.push(n) });
  assert.ok(fs.readFileSync(dest).equals(bytes) && seen.length > 0);
  fs.rmSync(dest);
  await assert.rejects(download({ fetchImpl: serve({}, Buffer.from('tampered'.repeat(100))), address: 'https://x.test/u', info: list, dest }), /damaged/);
  assert.ok(!fs.existsSync(dest), 'a bad file is deleted');
  await assert.rejects(download({ fetchImpl: serve({}, Buffer.concat([bytes, Buffer.from('!')])), address: 'https://x.test/u', info: list, dest }), /damaged/);
});

test('a "moved" address is followed once, only when it answers with a proper list', async () => {
  const there = { ...list, version: '1.2.0' };
  const feeds = { 'https://old.test/u/latest.json': { ...list, moved: 'https://new.test/pos' }, 'https://new.test/pos/latest.json': { ...there, moved: 'https://third.test' } };
  const fetchImpl = async (url) => (feeds[url] ? { ok: true, json: async () => feeds[url] } : { ok: false });
  const r = await check({ fetchImpl, address: 'https://old.test/u', current: '1.0.0' });
  assert.deepEqual([r.version, r.from, r.movedTo], ['1.2.0', 'https://new.test/pos', 'https://new.test/pos'], 'one step only: the third address is not followed');
  feeds['https://new.test/pos/latest.json'] = null;   // the new place is not there yet: stay on the old one
  const stay = await check({ fetchImpl, address: 'https://old.test/u', current: '1.0.0' });
  assert.deepEqual([stay.version, stay.movedTo], ['1.1.0', '']);
  feeds['https://old.test/u/latest.json'] = { ...list, moved: 'http://evil.test' };   // not https: ignored
  assert.equal((await check({ fetchImpl, address: 'https://old.test/u', current: '1.0.0' })).movedTo, '');
});
