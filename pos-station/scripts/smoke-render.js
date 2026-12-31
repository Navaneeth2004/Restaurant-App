'use strict';
/**
 * Run with `npm run smoke`. Draws a ticket (with Malayalam), sends it to a pretend network printer on this computer, and writes what the
 * printer received as a picture, so the look can be checked without a real printer. Optional argument: folder for the picture.
 */
const fs = require('fs');
const net = require('net');
const path = require('path');
const { app } = require('electron');
const { dotsFor, encodeTicket } = require('../src/core/escpos');
const { sendRaw } = require('../src/core/net-printer');
const render = require('../src/render');
const { ticketHtml } = require('../../backend/src/services/print/ticket-html');

const out = process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2] : __dirname;
// Windows apps have no console: everything is also written to smoke.log next to the pictures
const logFile = path.join(out, 'smoke.log');
fs.writeFileSync(logFile, '');
const say = (...a) => { const line = a.map(x => (x instanceof Error ? x.stack : String(x))).join(' '); fs.appendFileSync(logFile, `${line}\n`); console.log(line); };
const ticket = {
  kind: 'new', table: 'Table 4', parcel: false, at: new Date().toISOString(),
  items: [{ name: 'Chicken Biryani', quantity: 2, note: 'less spicy' }, { name: 'ചിക്കൻ ബിരിയാണി (മലയാളം)', quantity: 1, note: '' }, { name: 'Lime Soda', quantity: 3, note: '' }],
};

/** Decodes the first GS v 0 band back into rows of dots (the pretend printer's paper). */
function decode(buf) {
  const rows = []; let at = 0;
  while ((at = buf.indexOf(Buffer.from([0x1d, 0x76, 0x30, 0x00]), at)) !== -1) {
    const bytes = buf[at + 4] + buf[at + 5] * 256; const height = buf[at + 6] + buf[at + 7] * 256;
    for (let y = 0; y < height; y++) rows.push(buf.subarray(at + 8 + y * bytes, at + 8 + (y + 1) * bytes));
    at += 8 + bytes * height;
  }
  return rows;
}

app.on('window-all-closed', () => { /* the script ends the app itself */ });
app.whenReady().then(async () => {
  let code = 0;
  try {
    const received = [];
    const server = net.createServer(s => s.on('data', d => received.push(d)));
    await new Promise(r => server.listen(19100, '127.0.0.1', r));
    for (const paper of [58, 80]) {
      received.length = 0;
      const bitmap = await require('../src/render').toBitmap(ticketHtml(ticket, { paperMm: paper }), dotsFor(paper), paper);
      await sendRaw({ host: '127.0.0.1', port: 19100, data: encodeTicket(bitmap, { cut: true }) });
      await new Promise(r => setTimeout(r, 200));
      const data = Buffer.concat(received);
      const rows = decode(data);
      const width = rows[0].length * 8;
      const ink = rows.reduce((n, r) => n + [...r].reduce((a, b) => a + b.toString(2).replace(/0/g, '').length, 0), 0);
      say(`${paper} mm: ${data.length} bytes, picture ${width} x ${rows.length} dots, ${ink} inked dots, cut=${data.includes(Buffer.from([0x1d, 0x56, 0x42, 0x00]))}`);
      if (width !== dotsFor(paper) || ink < 500) throw new Error('the picture looks wrong');
      // a PBM picture of what the printer would put on paper
      const pbm = Buffer.concat([Buffer.from(`P4\n${width} ${rows.length}\n`), ...rows]);
      fs.writeFileSync(path.join(out, `ticket-${paper}.pbm`), pbm);
    }
    server.close();
    say('printers seen by Windows:', (await new (require('electron').BrowserWindow)({ show: false }).webContents.getPrintersAsync()).map(p => p.name).join(', ') || '(none)');
  } catch (e) { say('SMOKE FAILED', e); code = 1; }
  app.exit(code);
});
