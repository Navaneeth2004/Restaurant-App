'use strict';
/** A stand-in for the POS server: answers /api/health, stops when told to, and can crash on purpose. */
const http = require('http');

const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}'); });
server.listen(Number(process.env.PORT), '0.0.0.0', () => console.log('fake server up'));
process.on('message', (m) => { if (m === 'shutdown') server.close(() => process.exit(0)); });
if (process.env.CRASH_AFTER_MS) setTimeout(() => process.exit(3), Number(process.env.CRASH_AFTER_MS));
