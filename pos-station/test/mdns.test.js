'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { reply, questions, Responder } = require('../src/server/machine/mdns');

/** A question the way a phone sends it. */
function ask(name, type) {
  const h = Buffer.alloc(12); h.writeUInt16BE(1, 4);
  const labels = Buffer.concat([...name.split('.').map(l => Buffer.concat([Buffer.from([l.length]), Buffer.from(l)])), Buffer.from([0])]);
  const tail = Buffer.alloc(4); tail.writeUInt16BE(type, 0); tail.writeUInt16BE(1, 2);
  return Buffer.concat([h, labels, tail]);
}
/** The A records in an answer: the four bytes at the end of each. */
const ips = (buf) => { const out = []; let at = 12; while (at < buf.length) { let p = at; while (buf[p] !== 0) p += 1 + buf[p]; p += 1; const type = buf.readUInt16BE(p); const len = buf.readUInt16BE(p + 8); if (type === 1) out.push([...buf.subarray(p + 10, p + 14)].join('.')); at = p + 10 + len; } return out; };

test('a question is read back, in lower case', () => {
  assert.deepEqual(questions(ask('Restaurant.LOCAL', 1)), [{ name: 'restaurant.local', type: 1 }]);
  assert.deepEqual(questions(Buffer.from('nonsense')), []);
});

test('asking where restaurant.local is gets this PC\'s addresses; other names get nothing', () => {
  const answer = reply(ask('restaurant.local', 1), 'restaurant.local', ['192.168.1.46', '10.0.0.5']);
  assert.deepEqual(ips(answer), ['192.168.1.46', '10.0.0.5']);
  assert.equal(reply(ask('printer.local', 1), 'restaurant.local', ['192.168.1.46']), null);
  assert.equal(reply(ask('restaurant.local', 1), '', ['192.168.1.46']), null, 'no name set: silent');
  assert.equal(reply(ask('restaurant.local', 1), 'restaurant.local', []), null, 'no address: silent');
});

test('the IPv6 question gets a "none" so nobody waits for it, and replies are never answered', () => {
  const none = reply(ask('restaurant.local', 28), 'restaurant.local', ['192.168.1.46']);
  assert.ok(none && ips(none).length === 0);
  assert.equal(reply(reply(ask('restaurant.local', 1), 'restaurant.local', ['192.168.1.46']), 'restaurant.local', ['192.168.1.46']), null);
});

test('the name follows the address: it is read at every question', () => {
  let address = '192.168.1.46'; const sent = []; let onMessage;
  const socket = { on: (e, f) => { if (e === 'message') onMessage = f; }, bind: () => {}, send: (b) => sent.push(b), close: () => {} };
  const r = new Responder({ name: () => 'restaurant', addresses: () => [address], log: () => {}, socket: () => socket });
  r.start(); assert.equal(r.state(), 'on');
  onMessage(ask('restaurant.local', 1)); address = '192.168.1.99'; onMessage(ask('restaurant.local', 1));
  assert.deepEqual(sent.map(ips), [['192.168.1.46'], ['192.168.1.99']]);
  r.stop(); assert.equal(r.state(), 'off');
});

test('a name another PC already answers to is not taken over, and is asked about again later', () => {
  const sent = []; let onMessage;
  const socket = { on: (e, f) => { if (e === 'message') onMessage = f; }, bind: (_p, cb) => cb && cb(), addMembership: () => {}, setMulticastTTL: () => {}, setMulticastLoopback: () => {}, setMulticastInterface: () => {}, send: (b) => sent.push(b), close: () => {} };
  const r = new Responder({ name: () => 'restaurant', addresses: () => ['192.168.1.46'], own: () => ['192.168.1.46'], log: () => {}, socket: () => socket, probeMs: 10 });
  r.start();
  const theirs = reply(ask('restaurant.local', 1), 'restaurant.local', ['192.168.1.99']);
  onMessage(theirs, { address: '192.168.1.99' });
  assert.equal(r.state(), 'taken'); assert.equal(r.rival, '192.168.1.99');
  const before = sent.length; onMessage(ask('restaurant.local', 1), { address: '192.168.1.50' });
  assert.equal(sent.length, before, 'it stays silent while the name belongs to someone else');
  onMessage(theirs, { address: '192.168.1.46' });   // its own announcement coming back is not a rival
  r.stop();
});
