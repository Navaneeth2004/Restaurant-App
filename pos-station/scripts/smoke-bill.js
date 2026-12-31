'use strict';
/**
 * Run with `npx electron scripts/smoke-bill.js <info.json> <folder>`. info.json: { base, key, id1, id2, paper2 } of a running POS with
 * bills queued for a helper (see backend). Opens each bill's page the way the helper does, turns it into printer bytes and saves a picture.
 */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { dotsFor, encodeTicket } = require('../src/core/escpos');
const render = require('../src/render');

const info = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = process.argv[3];
const log = path.join(out, 'smoke-bill.log');
fs.writeFileSync(log, '');
const say = (...a) => fs.appendFileSync(log, `${a.map(x => (x instanceof Error ? x.stack : String(x))).join(' ')}\n`);

app.on('window-all-closed', () => undefined);
app.whenReady().then(async () => {
  let code = 0;
  try {
    for (const [name, id, paperText] of [['classic', info.id1, '58mm'], ['styled', info.id2, info.paper2]]) {
      if (!id) continue;
      const paper = paperText === '80mm' ? 80 : 58;
      const bitmap = await render.billToBitmap(`${info.base}/helper-print/${id}`, info.key, dotsFor(paper), paper);
      const bytes = encodeTicket(bitmap, { cut: true });
      const mono = require('../src/core/escpos').toMonochrome(bitmap);
      const ink = mono.reduce((n, r) => n + r.reduce((a, b) => a + b, 0), 0);
      say(`${name}: ${paper} mm -> ${bitmap.width} x ${bitmap.height} dots, ${ink} inked, ${bytes.length} bytes`);
      const rows = mono.map(r => { const b = Buffer.alloc(Math.ceil(r.length / 8)); r.forEach((v, x) => { if (v) b[x >> 3] |= 0x80 >> (x & 7); }); return b; });
      fs.writeFileSync(path.join(out, `bill-${name}.pbm`), Buffer.concat([Buffer.from(`P4\n${bitmap.width} ${bitmap.height}\n`), ...rows]));
      if (ink < 500) throw new Error(`${name}: the picture is nearly empty`);
    }
    // a bill that does not exist must fail loudly, not print a blank
    try { await render.billToBitmap(`${info.base}/helper-print/99999`, info.key, 384, 58); say('missing bill: NOT REFUSED'); code = 1; } catch (e) { say(`missing bill refused: ${e.message}`); }
    try { await render.billToBitmap(`${info.base}/helper-print/${info.id1}`, 'bad.key', 384, 58); say('bad key: NOT REFUSED'); code = 1; } catch (e) { say(`bad key refused: ${e.message}`); }
  } catch (e) { say('SMOKE FAILED', e); code = 1; }
  app.exit(code);
});
