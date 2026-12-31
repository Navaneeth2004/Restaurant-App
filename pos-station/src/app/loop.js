'use strict';
/** The printing loop (ask the POS for waiting tickets, print, report) and the check for a newer installer. */
const path = require('path');
const { app, shell } = require('electron');
const { Api } = require('../core/api');
const { Poller } = require('../core/poller');
const { served, prints, runsServer } = require('../core/config');
const ctx = require('./ctx');
const { log } = require('./log');
const { unlockKey, paired } = require('./secure');
const { printJob } = require('./printing');
const { push } = require('./window');
const updates = require('./local/updates');

const ticketName = (job) => (job.kind === 'bill' ? `Bill · ${job.ticket.table}` : `${job.ticket.kind === 'new' ? 'New order' : job.ticket.kind} · ${job.ticket.table}`);
function remember(text, ok) {
  ctx.status.recent = [{ at: new Date().toISOString(), text, ok }, ...ctx.status.recent].slice(0, 8);
  push();
}

function stopLoop() { if (ctx.poller) ctx.poller.stop(); ctx.poller = null; ctx.api = null; }

function startLoop() {
  stopLoop();
  if (!paired() || !prints(ctx.cfg)) { ctx.status.state = 'idle'; push(); return; }
  ctx.api = new Api({ serverUrl: ctx.cfg.serverUrl, deviceKey: unlockKey(ctx.cfg.deviceKey) });
  ctx.poller = new Poller({ api: ctx.api, print: printJob, serves: () => served(ctx.cfg) });
  ctx.poller.on('state', ({ state, error }) => { ctx.status.state = state; ctx.status.error = error; log(`state ${state} ${error || ''}`); push(); });
  ctx.poller.on('printed', (job) => { log(`printed ${job.id}`); remember(`${ticketName(job)}: printed`, true); });
  ctx.poller.on('failed', (job, why) => { log(`failed ${job.id} ${why}`); remember(`${ticketName(job)}: ${why}`, false); });
  ctx.poller.start();
}

/** Asks the server whether a newer helper exists (now, then every 6 hours). The person decides when to install it. */
async function checkUpdate() {
  if (runsServer(ctx.cfg)) {   // the POS is on this computer: the update comes from the update address, not from a POS server
    if (updates.configured()) await updates.check().catch((e) => log(`update check: ${e.message}`));
    return;
  }
  if (!ctx.api || !paired()) return;
  try {
    const r = await ctx.api.update(app.getVersion());
    ctx.update = r && r.available ? { version: r.version } : null;
    if (ctx.win && !ctx.win.isDestroyed()) ctx.win.webContents.send('update', ctx.update);
  } catch { /* offline or the plan does not include it: ask again later */ }
}

/** Downloads the newest installer and starts it; the helper closes so the installer can replace it. */
async function installUpdate() {
  if (runsServer(ctx.cfg)) return updates.install();
  if (!ctx.api) throw new Error('Join the restaurant first.');
  const file = path.join(app.getPath('temp'), 'POS-Print-Helper-Setup.exe');
  await ctx.api.downloadUpdate(file);
  const failed = await shell.openPath(file);
  if (failed) throw new Error(failed);
  ctx.quitting = true; setTimeout(() => app.quit(), 1500);
}

module.exports = { startLoop, stopLoop, checkUpdate, installUpdate };
