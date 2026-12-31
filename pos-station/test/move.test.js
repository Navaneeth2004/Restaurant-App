'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const move = require('../src/server/machine/move');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'station-move-'));

/** A zip written by hand (no compression), so a test can hold names a real program would never write. */
function zipOf(entries) {
  const locals = []; const centrals = []; let offset = 0;
  for (const [name, text] of entries) {
    const data = Buffer.from(text); const n = Buffer.from(name); const crc = zlib.crc32(data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, n, data); centrals.push(central, n); offset += 30 + n.length + data.length;
  }
  const body = Buffer.concat(locals); const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(body.length, 16);
  return Buffer.concat([body, dir, end]);
}

test('all the data goes into one zip and comes back on another computer, and what was there is kept', async () => {
  const a = tmp(); const out = tmp(); const b = tmp();
  const data = path.join(a, 'data'); fs.mkdirSync(path.join(data, 'tenants'), { recursive: true }); fs.mkdirSync(path.join(data, 'files', 'r1'), { recursive: true });
  fs.writeFileSync(path.join(data, 'accounts.db'), 'central'); fs.writeFileSync(path.join(data, 'tenants', 'r1.db'), 'restaurant'); fs.writeFileSync(path.join(data, 'files', 'r1', 'photo.jpg'), 'photo');
  const zip = await move.pack({ dataDir: data, outDir: out });
  assert.ok(fs.existsSync(zip) && zip.endsWith('.zip'));
  assert.ok((await move.inspect(zip)).includes('accounts.db'));

  const target = path.join(b, 'data'); fs.mkdirSync(target); fs.writeFileSync(path.join(target, 'accounts.db'), 'the new computer\'s own');
  const { keptAt } = await move.unpack({ zip, dataDir: target });
  assert.equal(fs.readFileSync(path.join(target, 'accounts.db'), 'utf8'), 'central');
  assert.equal(fs.readFileSync(path.join(target, 'tenants', 'r1.db'), 'utf8'), 'restaurant');
  assert.equal(fs.readFileSync(path.join(target, 'files', 'r1', 'photo.jpg'), 'utf8'), 'photo');
  assert.equal(fs.readFileSync(path.join(keptAt, 'accounts.db'), 'utf8'), 'the new computer\'s own', 'nothing is deleted');
  for (const d of [a, out, b]) fs.rmSync(d, { recursive: true, force: true });
});

test('a folder with no data is refused, and so is a file that is not ours', async () => {
  const d = tmp();
  await assert.rejects(move.pack({ dataDir: path.join(d, 'nothing'), outDir: d }), /no restaurant data/);
  const other = path.join(d, 'other.zip'); fs.writeFileSync(other, zipOf([['holiday.txt', 'hi']]));
  await assert.rejects(move.inspect(other), /not a file made by/);
  fs.writeFileSync(path.join(d, 'junk.zip'), 'not a zip at all');
  await assert.rejects(move.inspect(path.join(d, 'junk.zip')), /not a file made by/);
  await assert.rejects(move.inspect(path.join(d, 'missing.zip')), /not found/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('a file that reaches outside its folder is refused and nothing is written', async () => {
  const d = tmp(); const data = path.join(d, 'data'); fs.mkdirSync(data); fs.writeFileSync(path.join(data, 'accounts.db'), 'mine');
  const evil = path.join(d, 'evil.zip'); fs.writeFileSync(evil, zipOf([['accounts.db', 'x'], ['../escaped.txt', 'bad']]));
  await assert.rejects(move.unpack({ zip: evil, dataDir: data }), /not safe/);
  assert.equal(fs.readFileSync(path.join(data, 'accounts.db'), 'utf8'), 'mine');
  assert.ok(!fs.existsSync(path.join(d, 'escaped.txt')));
  assert.deepEqual(fs.readdirSync(d).filter(n => n.includes('incoming')), []);
  fs.rmSync(d, { recursive: true, force: true });
});
