'use strict';
/**
 * POS Station. Runs in the tray. It can (1) print kitchen tickets and bills silently for a POS server, (2) run the POS server itself on
 * this computer for a restaurant that has no internet server, or both. The window is for set-up and for looking after the server.
 * This file only starts things; each part is in src/app/.
 */
const path = require('path');
const { app } = require('electron');
const { load, modeOf } = require('./core/config');
const ctx = require('./app/ctx');
const { log, flush, catchAll } = require('./app/log');
const { paired } = require('./app/secure');
const { startLoop, checkUpdate } = require('./app/loop');
const { makeTray, showWindow } = require('./app/window');
const { applyMode, stopStationThenExit } = require('./app/station-control');
const helperIpc = require('./app/ipc/helper');
const stationIpc = require('./app/ipc/station');
const maintenanceIpc = require('./app/ipc/maintenance');

// the settings of the old Print Helper (its device key, printers) stay where they were, so an update keeps every restaurant joined
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'POS Print Helper'));
const firstCopy = app.requestSingleInstanceLock();
if (!firstCopy) app.exit(0);   // another copy is running: this one must not start a server or a tray of its own
catchAll();

const needsSetup = () => !modeOf(ctx.cfg) || (modeOf(ctx.cfg) === 'helper' && !paired()) || (!!ctx.station && ctx.station.needsOwner());

app.whenReady().then(() => {
  if (!firstCopy) return;
  ctx.configFile = path.join(app.getPath('userData'), 'config.json');
  ctx.cfg = load(ctx.configFile);
  if (app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {   // only the installed program starts with Windows (not a test profile)
    app.setLoginItemSettings({ openAtLogin: false, name: 'POS Print Helper' });   // the entry the program had before it was renamed
    app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] });
  }
  log(`started v${app.getVersion()}`);
  helperIpc.register(); stationIpc.register(); maintenanceIpc.register(); makeTray(); startLoop();
  setTimeout(() => { void checkUpdate(); }, 5000); setInterval(() => { void checkUpdate(); }, 6 * 3600000);
  if (!process.argv.includes('--hidden') || !modeOf(ctx.cfg)) showWindow();
  void applyMode().then(() => { if (needsSetup()) showWindow(); }).catch((e) => log(`start-up failed: ${e.stack}`));
});
app.on('second-instance', showWindow);
app.on('before-quit', stopStationThenExit);
app.on('will-quit', flush);
app.on('window-all-closed', () => { /* stay in the tray */ });
