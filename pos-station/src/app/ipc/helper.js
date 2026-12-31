'use strict';
/** What the Printers tab asks: join a restaurant, choose printers, test print, update. */
const { app, ipcMain } = require('electron');
const { Api, pair } = require('../../core/api');
const { PRINTER_DEFAULTS, save } = require('../../core/config');
const ctx = require('../ctx');
const { lockKey, unlockKey, paired } = require('../secure');
const { printPage, printBill } = require('../printing');
const { startLoop, stopLoop, installUpdate } = require('../loop');
const { LABEL, push } = require('../window');
const { withTimeout } = require('../../core/with-timeout');

const cleanPrinters = (input) => Object.fromEntries(Object.entries(input || {}).map(([key, p]) => [String(key), {
  mode: p.mode === 'network' ? 'network' : 'windows',
  name: String(p.name || '').slice(0, 200), host: String(p.host || '').slice(0, 100), port: Math.min(65535, Math.max(1, Number(p.port) || PRINTER_DEFAULTS.port)),
  copies: Math.min(5, Math.max(1, Math.floor(Number(p.copies) || 1))), cut: p.cut !== false, drawer: p.drawer === true,
}]));

let lastKitchens = null;   // the kitchens as the POS last told them: saving printers must not wait for the POS to answer again

async function snapshot({ fresh = true } = {}) {
  const { cfg, status } = ctx;
  const out = { paired: paired(), serverUrl: cfg.serverUrl, restaurant: cfg.restaurant, deviceName: cfg.deviceName, printers: cfg.printers, status: { ...status, label: LABEL[status.state] }, version: app.getVersion(), update: ctx.update, kitchens: null, system: [] };
  try { out.system = (await withTimeout(ctx.win.webContents.getPrintersAsync(), 4000, 'Windows did not list the printers.')).map(p => ({ name: p.name, label: p.displayName || p.name, isDefault: p.isDefault })); } catch { /* the window may be closing, or the Windows print service is stuck */ }
  if (out.paired && ctx.api) {
    if (fresh || !lastKitchens) { try { lastKitchens = await ctx.api.config(); } catch (e) { out.kitchensError = e.message; } }
    out.kitchens = lastKitchens;
  } else lastKitchens = null;
  return out;
}

async function joinWith(serverUrl, code, deviceName) {
  const name = String(deviceName || '').slice(0, 40) || 'Print helper';
  const r = await pair({ serverUrl, code, deviceName: name });
  ctx.cfg = { ...ctx.cfg, serverUrl: r.serverUrl, deviceKey: lockKey(r.deviceKey), restaurant: r.restaurant, deviceName: name, printers: {} };
  save(ctx.configFile, ctx.cfg); startLoop();
  return snapshot();
}

function register() {
  ipcMain.handle('app:state', snapshot);
  // the kitchens change in the POS (a kitchen starts using tickets, one is added): the window asks again now and then
  ipcMain.handle('app:install-update', installUpdate);
  ipcMain.handle('app:kitchens', async () => (ctx.api ? ctx.api.config() : null));
  ipcMain.handle('app:pair', (_e, form) => joinWith(form.serverUrl, form.code, form.deviceName));
  ipcMain.handle('app:unpair', async () => {
    stopLoop(); ctx.cfg = { ...ctx.cfg, serverUrl: '', deviceKey: '', restaurant: null, printers: {} }; save(ctx.configFile, ctx.cfg);
    ctx.status.state = 'idle'; push(); return snapshot();
  });
  ipcMain.handle('app:save-printers', async (_e, printers) => { ctx.cfg = { ...ctx.cfg, printers: cleanPrinters(printers) }; save(ctx.configFile, ctx.cfg); return snapshot({ fresh: false }); });
  ipcMain.handle('app:test', async (_e, key, paper) => {
    const printer = ctx.cfg.printers[String(key)] ? { ...PRINTER_DEFAULTS, ...ctx.cfg.printers[String(key)] } : null;
    if (!printer) throw new Error('Choose a printer for this kitchen and save first.');
    const testApi = new Api({ serverUrl: ctx.cfg.serverUrl, deviceKey: unlockKey(ctx.cfg.deviceKey) });
    if (String(key) === 'bill') { await printBill(await testApi.sampleBill(paper === '58mm' ? '58mm' : '80mm'), printer); return true; } // a sample BILL, drawn like a real one
    const sample = await testApi.sample();
    await printPage(sample.html, sample.paper_mm, printer);
    return true;
  });
}

module.exports = { register, joinWith };
