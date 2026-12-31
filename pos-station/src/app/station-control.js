'use strict';
/** Running the POS on this computer: make the station, open the POS, quit safely, and follow the chosen mode. */
const path = require('path');
const { app, dialog, shell, powerSaveBlocker } = require('electron');
const { save, runsServer } = require('../core/config');
const { Station } = require('../server/station');
const { locate } = require('../server/machine/paths');
const ctx = require('./ctx');
const { log, flush } = require('./log');
const { startLoop, stopLoop } = require('./loop');
const lock = require('./local/lock');
const { push, pushStation, trayMenu, showWindow, whenLoaded } = require('./window');

function ensureStation() {
  if (ctx.station) return ctx.station;
  ctx.station = new Station({
    located: locate({ packaged: app.isPackaged, resourcesPath: process.resourcesPath, devRoot: path.join(__dirname, '..', '..', '..') }),
    dirs: ctx.dirs, log, getCfg: () => ctx.cfg, saveCfg: (next) => { ctx.cfg = next; save(ctx.configFile, ctx.cfg); },
  });
  ctx.station.on('change', pushStation);
  return ctx.station;
}

const openPos = () => { if (ctx.station) void shell.openExternal(`http://localhost:${ctx.station.settings().port}`); };

/** Quitting stops the POS for every tablet, so a person is asked first. */
async function quit() {
  if (ctx.station) {
    if (!lock.isOpen()) {   // stopping the POS needs the admin PIN: the window asks for it, then calls quit again
      showWindow(); whenLoaded(() => ctx.win.webContents.send('do', 'quit'));
      return;
    }
    const answer = await dialog.showMessageBox({ type: 'warning', buttons: ['Keep running', 'Quit and stop the POS'], defaultId: 0, cancelId: 0, title: 'POS Station', message: 'Quitting stops the POS on every tablet and phone.', detail: 'Close this window instead to keep it running in the background.' });
    if (answer.response !== 1) return;
  }
  ctx.quitting = true; app.quit();
}

/** Starts or stops the server part and the printing part to match the chosen mode. */
async function applyMode() {
  if (runsServer(ctx.cfg)) {
    await ensureStation().begin();
    if (ctx.blocker === null) ctx.blocker = powerSaveBlocker.start('prevent-app-suspension');   // the PC must not sleep while the POS runs
  } else {
    if (ctx.station) { await ctx.station.end(); ctx.station = null; }
    if (ctx.blocker !== null) { powerSaveBlocker.stop(ctx.blocker); ctx.blocker = null; }
  }
  stopLoop(); startLoop(); trayMenu(); push();
  if (ctx.win && !ctx.win.isDestroyed()) ctx.win.webContents.send('mode');
}

async function waitRunning(s, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (s.sup && s.sup.info.state === 'running') return; await new Promise(r => setTimeout(r, 500)); }
  throw new Error('The POS did not start in time. Look at the Status tab.');
}

/** On quit the server closes its databases first. */
function stopStationThenExit(event) {
  ctx.quitting = true;
  if (!ctx.station || ctx.stopping) return;
  event.preventDefault(); ctx.stopping = true;
  ctx.station.end().catch(() => {}).finally(() => { flush(); app.exit(0); });
}

ctx.actions.openPos = openPos;
ctx.actions.applyMode = applyMode;
ctx.actions.quit = quit;

module.exports = { ensureStation, openPos, applyMode, waitRunning, stopStationThenExit };
