'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { dotsFor, toMonochrome, rasterBand, encodeTicket, CUT, DRAWER } = require('../src/core/escpos');

// a BGRA picture from rows of 'X' (black) and '.' (white)
const picture = (...rows) => {
  const width = rows[0].length;
  const data = Buffer.alloc(width * rows.length * 4, 255);
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3); }));
  return { width, height: rows.length, data };
};

test('58 mm is 384 dots and 80 mm is 576 dots', () => {
  assert.strictEqual(dotsFor(58), 384);
  assert.strictEqual(dotsFor('80'), 576);
  assert.strictEqual(dotsFor('70'), 384);
});

test('black becomes ink, white and see-through become paper', () => {
  const mono = toMonochrome(picture('X.', '.X'));
  assert.deepStrictEqual([...mono[0]], [1, 0]);
  assert.deepStrictEqual([...mono[1]], [0, 1]);
  const clear = { width: 1, height: 1, data: Buffer.from([0, 0, 0, 0]) };
  assert.strictEqual(toMonochrome(clear)[0][0], 0);
});

test('a raster band packs eight dots to a byte, left dot first, with the GS v 0 header', () => {
  const band = rasterBand(toMonochrome(picture('X.......X', '.X.......')));
  assert.deepStrictEqual([...band.subarray(0, 8)], [0x1d, 0x76, 0x30, 0x00, 2, 0, 2, 0]);
  assert.deepStrictEqual([...band.subarray(8)], [0b10000000, 0b10000000, 0b01000000, 0]);
});

test('a ticket is init, the picture, some paper and a cut', () => {
  const out = encodeTicket(picture('X.', '.X'));
  assert.deepStrictEqual([...out.subarray(0, 2)], [0x1b, 0x40]);
  assert.ok(out.includes(Buffer.from([0x1d, 0x76, 0x30])));
  assert.deepStrictEqual([...out.subarray(out.length - 4)], [...CUT]);
});

test('cut can be switched off, the drawer opened and copies repeated', () => {
  const plain = encodeTicket(picture('X'), { cut: false });
  assert.ok(!plain.includes(CUT));
  assert.ok(encodeTicket(picture('X'), { drawer: true }).includes(DRAWER));
  const two = encodeTicket(picture('X'), { copies: 2 });
  assert.strictEqual(two.length, encodeTicket(picture('X'), { copies: 1 }).length * 2);
});

test('a tall ticket is sent in bands of at most 255 rows', () => {
  const tall = { width: 8, height: 600, data: Buffer.alloc(8 * 600 * 4, 255) };
  const out = encodeTicket(tall, { cut: false, feedLines: 0 });
  let bands = 0; let at = 0;
  while ((at = out.indexOf(Buffer.from([0x1d, 0x76, 0x30, 0x00]), at)) !== -1) { bands++; at += 4; }
  assert.strictEqual(bands, 3);
});
