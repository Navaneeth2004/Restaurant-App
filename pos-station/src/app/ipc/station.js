'use strict';
/** What the window asks about running the POS on this computer. */
const fs = require('fs');
const path = require('path');
const { app, ipcMain, dialog, shell } = require('electron');
const { save, modeOf } = require('../../core/config');
const firewall = require('../../server/machine/firewall');
const support = require('../../server/machine/support');
const elevate = require('../../server/machine/elevate');
const lock = require('../local/lock');
const ctx = require('../ctx');
const { flush, log, logFile, serverLogFile } = require('../log');
const { ensureStation, openPos, applyMode, waitRunning } = require('../station-control');
const { applyTheme } = require('../window');
const { joinWith } = require('./helper');

const need = () => { if (!ctx.station) throw new Error('The POS does not run on this computer.'); return ctx.station; };

function register() {
  ipcMain.handle('station:info', async () => ({ mode: modeOf(ctx.cfg), snapshot: ctx.station ? await ctx.station.snapshot() : null }));
  ipcMain.handle('station:set-mode', async (_e, mode) => {
    if (!['helper', 'server', 'both'].includes(mode)) throw new Error('Choose one of the three.');
    if (modeOf(ctx.cfg)) lock.ensure();   // the first choice is free; changing it later needs the admin PIN
    ctx.cfg = { ...ctx.cfg, mode }; save(ctx.configFile, ctx.cfg);
    // the first start can take a while: the window shows "getting ready" meanwhile and is told when it is done
    void applyMode().catch((e) => log(`mode change failed: ${e.stack}`));
  });
  ipcMain.handle('station:start', () => need().start());
  ipcMain.handle('station:retry', () => need().retry());
  ipcMain.handle('station:stop', () => { lock.ensure(); return need().stop(); });
  ipcMain.handle('station:restart', () => need().restart());
  ipcMain.handle('station:open-pos', openPos);
  ipcMain.handle('station:firewall', async (_e, on) => { if (!on) lock.ensure(); const p = need().settings().port; await (on ? firewall.open(p, undefined, need().cache.networks, need().o.located.nodeExe) : firewall.close(p)); await need().refreshFirewall(); });
  ipcMain.handle('station:make-private', async () => { const s = need(); await firewall.makePrivate(s.cache.networks, s.settings().port); await s.refreshFirewall(); });
  ipcMain.handle('station:accept-address', () => need().acceptAddress());
  ipcMain.handle('station:clear-notice', () => need().clearNotice());
  ipcMain.handle('station:backup-now', () => need().backupNow());
  ipcMain.handle('station:restore', (_e, name) => { lock.ensure(); return need().restore(String(name)); });
  ipcMain.handle('station:pick-folder', async () => {
    const r = await dialog.showOpenDialog(ctx.win, { title: 'Choose a folder or drive', properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? '' : r.filePaths[0];
  });
  ipcMain.handle('station:configure', (_e, form) => { lock.ensure(); return need().configure({ port: form.port, copyDir: String(form.copyDir || ''), wait: !!form.wait }); });
  ipcMain.handle('station:set-name', async (_e, name) => {
    lock.ensure();
    const s = need(); const n = await s.setName(name);
    if (n && !(await s.fw.status(s.settings().port)).names) await firewall.allowNames(s.settings().port);   // Windows asks once
    await s.refreshFirewall();
    return n;
  });
  ipcMain.handle('station:create-owner', (_e, form) => need().createOwner(form));
  ipcMain.handle('station:reset-password', (_e, email, password) => { lock.ensure(); return need().resetPassword(String(email), String(password)); });
  ipcMain.handle('station:unlock', (_e, pin) => lock.unlock(pin));
  ipcMain.handle('station:unlock-admin', async () => { if (!(await elevate.approved())) throw new Error('Windows did not get an administrator\'s approval.'); lock.open(); });
  ipcMain.handle('station:quit', () => { lock.ensure(); return ctx.actions.quit(); });
  ipcMain.handle('station:theme', (_e, name) => applyTheme(name));
  ipcMain.handle('station:connect-printers', async () => {
    const s = need(); await waitRunning(s, 45000);
    const { code } = await s.helperCode();
    return joinWith(`http://localhost:${s.settings().port}`, code, 'This computer');
  });
  ipcMain.handle('station:checks', () => need().runChecks());
  ipcMain.handle('station:support', async () => {
    const s = ensureStation();
    flush();
    return support.make({ outDir: app.getPath('desktop'), workDir: app.getPath('temp'), appLog: logFile(), serverLog: serverLogFile(), version: app.getVersion(), cfg: ctx.cfg, snapshot: await s.snapshot(), checks: await s.runChecks() });
  });
  ipcMain.handle('station:open-folder', (_e, kind) => { const dir = kind === 'logs' ? ctx.dirs.logs : ctx.dirs.data; fs.mkdirSync(dir, { recursive: true }); return shell.openPath(dir); });
  ipcMain.handle('station:version', () => app.getVersion());
}

module.exports = { register };
