'use strict';
const net = require('net');

/** Sends raw bytes to a network printer (usually port 9100) and waits until they were handed over. */
function sendRaw({ host, port = 9100, data, timeoutMs = 8000 }) {
  return new Promise((resolve, reject) => {
    if (!host) return reject(new Error('The printer address is empty.'));
    const socket = net.createConnection({ host, port });
    let done = false;
    const finish = (err) => { if (done) return; done = true; socket.destroy(); if (err) reject(err); else resolve(); };
    socket.setTimeout(timeoutMs, () => finish(new Error(`The printer at ${host} did not answer.`)));
    socket.once('error', (e) => finish(new Error(`Cannot reach the printer at ${host}: ${e.code || e.message}`)));
    socket.once('connect', () => socket.write(data, (err) => (err ? finish(err) : socket.end())));
    socket.once('close', () => finish());
  });
}

module.exports = { sendRaw };
