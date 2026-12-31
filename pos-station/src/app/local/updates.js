'use strict';
/**
 * Updating POS Station from inside the app, for a restaurant that runs the POS on its own computer: look for a newer version, make a safety copy
 * of the data, download and check the installer, stop the POS, run the installer quietly, and open the new version. (A computer that only prints
 * takes its update from the POS server instead: see loop.js.)
 */
const path = require('path');
const { spawn } = require('child_process');
const { app } = require('electron');
const updater = require('../../core/updater');
const ctx = require('../ctx');
const { log, flush } = require('../log');
const lock = require('./lock');

const address = () => String(process.env.STATION_UPDATE_URL || require('../../../package.json').updateUrl || '');   // the variable is for tests
const configured = () => !!address();
let latest = null;
let installing = false;

/** Tells the window what the banner should say. `step` is what is being done right now. */
function announce(step = '') {
  ctx.update = latest && latest.available ? { version: latest.version, notes: latest.notes, local: true, step } : null;
  if (ctx.win && !ctx.win.isDestroyed()) ctx.win.webContents.send('update', ctx.update);
}

async function check() {
  latest = await updater.check({ address: address(), current: app.getVersion() });
  announce();
  return { available: latest.available, version: latest.version, notes: latest.notes };
}

/** Waits until the installer has really started (or could not). */
const launch = (file) => new Promise((resolve, reject) => {
  const child = spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore' });   // quiet; and open the app again when it is done
  child.once('error', reject); child.once('spawn', () => { child.unref(); resolve(); });
});

async function install() {
  lock.ensure();
  if (installing) throw new Error('The update is already running.');
  if (!latest || !latest.available) await check();
  if (!latest.available) throw new Error('You already have the newest version.');
  installing = true;
  const file = path.join(app.getPath('temp'), `POS-Station-Update-${latest.version}.exe`);
  let stopped = false;
  try {
    if (ctx.station) { announce('Making a safety copy of your data…'); await ctx.station.backupNow(); }
    announce(`Downloading version ${latest.version}…`);
    await updater.download({ address: address(), info: latest, dest: file, onProgress: (got, total) => { if (total) announce(`Downloading version ${latest.version}… ${Math.round((got / total) * 100)}%`); } });
    announce('Installing. The POS is off for about a minute…');
    if (ctx.station) { await ctx.station.end(); stopped = true; }
    await launch(file);
  } catch (e) {
    installing = false; log(`update failed: ${e.message}`);
    if (stopped) await ctx.actions.applyMode();   // the old version carries on
    announce();
    throw e;
  }
  log(`updating to ${latest.version}`);
  ctx.quitting = true; flush(); setTimeout(() => app.exit(0), 1500);
}

module.exports = { check, install, configured };
