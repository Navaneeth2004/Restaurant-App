'use strict';
/**
 * Answers "where is restaurant.local?" on the restaurant's network (multicast DNS: the same thing iPhones, Macs and Windows use for
 * "name.local"), so tablets can open the POS by a short name that keeps working when the router gives this PC another number.
 * Plain Node (dgram), nothing to install.
 */
const dgram = require('dgram');
const os = require('os');

const GROUP = '224.0.0.251';
const PORT = 5353;
const TYPE = { A: 1, AAAA: 28, NSEC: 47, ANY: 255 };

const labels = (name) => Buffer.concat([...name.split('.').map(l => Buffer.concat([Buffer.from([l.length]), Buffer.from(l)])), Buffer.from([0])]);

/** The questions in a packet: [{ name, type }]. Replies, packets using name compression and broken packets give []. */
function questions(msg) {
  try {
    if (msg.length < 12 || (msg.readUInt16BE(2) & 0x8000)) return [];
    const out = []; let at = 12;
    for (let n = msg.readUInt16BE(4); n > 0; n -= 1) {
      const parts = []; let p = at;
      for (;;) {
        const len = msg[p];
        if (len === 0) { p += 1; break; }
        if (len === undefined || (len & 0xc0)) return [];
        parts.push(msg.toString('utf8', p + 1, p + 1 + len)); p += 1 + len;
      }
      out.push({ name: parts.join('.').toLowerCase(), type: msg.readUInt16BE(p) }); at = p + 4;
    }
    return out;
  } catch { return []; }
}

function record(name, type, rdata) {
  const head = Buffer.alloc(10);
  head.writeUInt16BE(type, 0); head.writeUInt16BE(0x8001, 2); head.writeUInt32BE(120, 4); head.writeUInt16BE(rdata.length, 8);
  return Buffer.concat([labels(name), head, rdata]);
}
const packet = (records) => { const h = Buffer.alloc(12); h.writeUInt16BE(0x8400, 2); h.writeUInt16BE(records.length, 6); return Buffer.concat([h, ...records]); };
/** A question for the name, as asked before a name is used: "does anyone else on this network already answer to it?" */
const query = (host) => { const h = Buffer.alloc(12); h.writeUInt16BE(1, 4); const t = Buffer.alloc(4); t.writeUInt16BE(TYPE.A, 0); t.writeUInt16BE(1, 2); return Buffer.concat([h, labels(host), t]); };
/** True when a packet is an answer that mentions `host`. */
const answersFor = (msg, host) => msg.length > 12 && (msg.readUInt16BE(2) & 0x8000) !== 0 && msg.includes(labels(host));
const everyAddress = () => Object.values(os.networkInterfaces()).flat().filter(Boolean).map(i => i.address);

const addressRecords = (host, addresses) => addresses.map(a => record(host, TYPE.A, Buffer.from(a.split('.').map(Number))));

/** The answer to a packet, or null when it does not ask about `host` (like "restaurant.local"). There is no IPv6 address: that question gets a proper "none", so nobody waits for it. */
function reply(msg, host, addresses) {
  const asked = questions(msg).filter(q => q.name === host);
  if (!host || !asked.length || !addresses.length) return null;
  const records = [];
  if (asked.some(q => q.type === TYPE.A || q.type === TYPE.ANY)) records.push(...addressRecords(host, addresses));
  if (asked.some(q => q.type === TYPE.AAAA)) records.push(record(host, TYPE.NSEC, Buffer.concat([labels(host), Buffer.from([0, 1, 0x40])])));
  return records.length ? packet(records) : null;
}

class Responder {
  /** @param o { name: () => 'restaurant' | '', addresses: () => ['192.168.1.46'], own: () => every address of this PC, log, socket: () => dgram socket (for tests) } */
  constructor(o) { this.o = o; this.socket = null; this.error = ''; this.rival = ''; }

  host() { const n = this.o.name(); return n ? `${n}.local` : ''; }
  /** 'on' | 'off' | 'error' (the name service could not start) | 'taken' (another PC on this network already uses the name) */
  state() { return this.error ? 'error' : this.rival ? 'taken' : this.socket ? 'on' : 'off'; }

  start() {
    if (this.socket) return;
    const s = (this.o.socket || (() => dgram.createSocket({ type: 'udp4', reuseAddr: true })))();
    this.socket = s; this.error = '';
    s.on('error', (e) => { this.error = e.message; this.o.log(`name lookup: ${e.message}`); });
    s.on('message', (msg, from) => {
      const host = this.host();
      if (from && host && answersFor(msg, host) && !(this.o.own || everyAddress)().includes(from.address)) {   // somebody else answers to our name: two PCs must not share one
        if (!this.rival) this.o.log(`name lookup: ${from.address} already answers to ${host}`);
        this.rival = from.address; return;
      }
      const out = this.rival ? null : reply(msg, host, this.o.addresses()); if (out) this.send(out);
    });
    s.bind(PORT, () => {
      for (const a of this.o.addresses()) { try { s.addMembership(GROUP, a); } catch { /* that adapter has no multicast */ } }
      try { s.setMulticastTTL(255); s.setMulticastLoopback(true); } catch { /* not essential */ }
      this.probe();
    });
  }

  /** Asks the network who has the name, then (a moment later, when nobody else answered) tells it the name is ours. */
  probe() {
    const host = this.host();
    if (!host) return;
    this.rival = '';
    this.send(query(host));
    clearTimeout(this.probing);
    this.probing = setTimeout(() => this.tell(), this.o.probeMs === undefined ? 1200 : this.o.probeMs);
  }

  /** A multicast packet leaves by one network adapter only (the one named), so it is sent once on each of this PC's adapters. */
  send(buf) {
    for (const a of this.o.addresses()) {
      try { this.socket.setMulticastInterface(a); } catch { /* not essential */ }
      try { this.socket.send(buf, PORT, GROUP); } catch { /* the socket is not ready yet */ }
    }
  }

  /** Tells the network the name now, instead of waiting to be asked (after a start, or a new name). A taken name is asked about again: the other PC may be gone. */
  announce() { if (this.rival) this.probe(); else this.tell(); }

  tell() {
    const host = this.host(); const addresses = this.o.addresses();
    if (this.socket && host && addresses.length && !this.rival) this.send(packet(addressRecords(host, addresses)));
  }

  stop() {
    clearTimeout(this.probing);
    if (this.socket) { try { this.socket.close(); } catch { /* already closed */ } this.socket = null; }
  }
}

module.exports = { Responder, reply, questions };
