'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ctx = require('../src/app/ctx');
const lock = require('../src/app/local/lock');

const withStation = (answers) => { ctx.station = { cache: { restaurants: [{ id: 'r1' }] }, admin: async (args, o) => { ctx.station.last = { args, o }; return { ok: answers.shift() }; } }; };

test('with no restaurant yet there is nothing to lock', () => {
  ctx.station = { cache: { restaurants: [] } };
  assert.equal(lock.isOpen(), true);
  assert.doesNotThrow(() => lock.ensure());
  ctx.station = null;
  assert.equal(lock.isOpen(), true);
});

test('once a restaurant exists the risky actions say LOCKED until the PIN is given', async () => {
  withStation([false, true]);
  assert.throws(() => lock.ensure(), /LOCKED/);
  await assert.rejects(lock.unlock('1357'), /not right. 4 tries left/);
  await lock.unlock('2468');
  assert.doesNotThrow(() => lock.ensure());
  assert.ok(!ctx.station.last.args.includes('2468'), 'the PIN is not on the command line');
  assert.equal(JSON.parse(ctx.station.last.o.input).pin, '2468');
});

test('five wrong PINs lock the PIN box for a while, even for the right PIN', async () => {
  withStation([false, false, false, false, false, true]);
  for (let i = 0; i < 4; i++) await assert.rejects(lock.unlock('0000'), /not right/);
  await assert.rejects(lock.unlock('0000'), /Too many wrong PINs/);
  await assert.rejects(lock.unlock('2468'), /Too many wrong PINs/);
});
