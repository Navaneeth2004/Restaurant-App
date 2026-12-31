'use strict';
/** The addresses tablets and phones can use to reach this PC. */
const os = require('os');

const VIRTUAL = /(vethernet|virtualbox|vmware|hyper-v|loopback|docker|wsl|tailscale|zerotier|bluetooth|vpn|radmin|hamachi|wireguard|nordlynx|openvpn|teredo|isatap)/i;
const rank = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
const isPrivate = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

/** @returns [{ name, address }] best first (home/office ranges, real adapters) */
function lanAddresses(interfaces = os.networkInterfaces()) {
  const out = [];
  for (const [name, list] of Object.entries(interfaces)) {
    if (VIRTUAL.test(name)) continue;
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal && isPrivate(i.address)) out.push({ name, address: i.address });
  }
  return out.sort((a, b) => rank(a.address) - rank(b.address));
}

const primary = (interfaces) => (lanAddresses(interfaces)[0] || { address: '' }).address;
const urlFor = (host, port) => (host ? `http://${host}${Number(port) === 80 ? '' : `:${port}`}` : '');

module.exports = { lanAddresses, primary, urlFor };
