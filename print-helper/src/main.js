'use strict';
/**
 * POS Print Helper. Runs in the tray on the computer next to the printers: asks the POS server for waiting kitchen tickets and prints
 * them silently. The window is only for set-up (join with a code, choose each kitchen's printer, test print).
 */
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, safeStorage, shell } = require('electron');
const { Api, pair } = require('./core/api');
const { Poller } = require('./core/poller');
const { PRINTER_DEFAULTS, load, save, served, printerFor, jobKey } = require('./core/config');
const { dotsFor, encodeTicket } = require('./core/escpos');
const { sendRaw } = require('./core/net-printer');
const render = require('./render');

if (!app.requestSingleInstanceLock()) app.quit();

let win = null; let tray = null; let quitting = false; let poller = null; let api = null;
let cfg; let configFile; let update = null;
const APP_ICON = path.join(__dirname, '..', 'build', 'icon.png');
const status = { state: 'idle', error: null, recent: [] };

// ---- log (kept small) ----
const logFile = () => path.join(app.getPath('userData'), 'helper.log');
function log(line) {
  try {
    const file = logFile();
    if (fs.existsSync(file) && fs.statSync(file).size > 500000) fs.renameSync(file, `${file}.old`);
    fs.appendFileSync(file, `${new Date().toISOString()} ${line}\n`);
  } catch { /* logging must never stop printing */ }
}
process.on('uncaughtException', (e) => log(`uncaught: ${e && e.stack}`));
process.on('unhandledRejection', (e) => log(`unhandled: ${e && (e.stack || e)}`));

// ---- device key: encrypted with Windows when possible ----
const lockKey = (key) => (safeStorage.isEncryptionAvailable() ? `enc:${safeStorage.encryptString(key).toString('base64')}` : `raw:${key}`);
function unlockKey(stored) {
  if (!stored) return '';
  if (stored.startsWith('enc:')) { try { return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64')); } catch { return ''; } }
  return stored.replace(/^raw:/, '');
}
const paired = () => !!(cfg.serverUrl && unlockKey(cfg.deviceKey));

// ---- printing ----
async function printPage(html, paperMm, printer) {
  if (printer.mode === 'network') {
    const bitmap = await render.toBitmap(html, dotsFor(paperMm), paperMm);
    const data = encodeTicket(bitmap, { cut: printer.cut, drawer: printer.drawer, copies: printer.copies });
    return sendRaw({ host: printer.host.trim(), port: Number(printer.port) || 9100, data });
  }
  if (!printer.name) throw new Error('No printer is chosen for this kitchen.');
  return render.toWindowsPrinter(html, paperMm, printer.name, printer.copies);
}

/** A customer bill: the app's bill page is opened with this helper's own key and printed. */
async function printBill(job, printer) {
  const url = `${cfg.serverUrl}${job.page}`;
  const key = unlockKey(cfg.deviceKey);
  if (printer.mode === 'network') {
    const bitmap = await render.billToBitmap(url, key, dotsFor(job.paper_mm), job.paper_mm);
    const data = encodeTicket(bitmap, { cut: printer.cut, drawer: printer.drawer, copies: printer.copies });
    return sendRaw({ host: printer.host.trim(), port: Number(printer.port) || 9100, data });
  }
  if (!printer.name) throw new Error('No printer is chosen for customer bills.');
  return render.billToWindowsPrinter(url, key, job.paper_mm, printer.name, printer.copies);
}

async function printJob(job) {
  const printer = printerFor(cfg, jobKey(job));
  if (!printer) throw new Error(job.kind === 'bill' ? 'No printer is chosen for customer bills in the Print Helper.' : 'No printer is chosen for this kitchen in the Print Helper.');
  if (job.kind === 'bill') await printBill(job, printer);
  else await printPage(job.html, job.paper_mm, printer);
}

// ---- the loop ----
const ticketName = (job) => (job.kind === 'bill' ? `Bill · ${job.ticket.table}` : `${job.ticket.kind === 'new' ? 'New order' : job.ticket.kind} · ${job.ticket.table}`);
function remember(text, ok) {
  status.recent = [{ at: new Date().toISOString(), text, ok }, ...status.recent].slice(0, 8);
  push();
}
function startLoop() {
  stopLoop();
  if (!paired()) { status.state = 'idle'; push(); return; }
  api = new Api({ serverUrl: cfg.serverUrl, deviceKey: unlockKey(cfg.deviceKey) });
  poller = new Poller({ api, print: printJob, serves: () => served(cfg) });
  poller.on('state', ({ state, error }) => { status.state = state; status.error = error; log(`state ${state} ${error || ''}`); push(); });
  poller.on('printed', (job) => { log(`printed ${job.id}`); remember(`${ticketName(job)}: printed`, true); });
  poller.on('failed', (job, why) => { log(`failed ${job.id} ${why}`); remember(`${ticketName(job)}: ${why}`, false); });
  poller.start();
}
/** Asks the server whether a newer helper exists (now, then every 6 hours). The person decides when to install it. */
async function checkUpdate() {
  if (!api || !paired()) return;
  try {
    const r = await api.update(app.getVersion());
    update = r && r.available ? { version: r.version } : null;
    if (win && !win.isDestroyed()) win.webContents.send('update', update);
  } catch { /* offline or the plan does not include it: ask again later */ }
}
/** Downloads the newest installer and starts it; the helper closes so the installer can replace it. */
async function installUpdate() {
  if (!api) throw new Error('Join the restaurant first.');
  const file = path.join(app.getPath('temp'), 'POS-Print-Helper-Setup.exe');
  await api.downloadUpdate(file);
  const failed = await shell.openPath(file);
  if (failed) throw new Error(failed);
  quitting = true; setTimeout(() => app.quit(), 1500);
}
function stopLoop() { if (poller) poller.stop(); poller = null; api = null; }

// ---- window and tray ----
function dot(r, g, b) {
  const size = 16; const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const inside = (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 36; const i = (y * size + x) * 4;
    buf.set(inside ? [b, g, r, 255] : [0, 0, 0, 0], i);
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}
const ICONS = { blocked: () => dot(239, 68, 68), online: () => dot(34, 197, 94), offline: () => dot(245, 158, 11), unlinked: () => dot(239, 68, 68), idle: () => dot(113, 113, 122) };
const LABEL = { online: 'Connected', offline: 'No connection. Retrying, at most every 30 seconds', unlinked: 'Removed from the restaurant. Join again with a new code.', blocked: 'The print helper is not part of this restaurant\'s plan right now. It will start by itself when it is switched on.', idle: 'Not set up yet' };

function push() {
  if (tray) { tray.setImage((ICONS[status.state] || ICONS.idle)()); tray.setToolTip(`POS Print Helper: ${LABEL[status.state] || ''}`); }
  if (win && !win.isDestroyed()) win.webContents.send('status', { ...status, label: LABEL[status.state] });
}
function showWindow() {
  if (!win || win.isDestroyed()) {
    win = new BrowserWindow({
      width: 720, height: 640, minWidth: 560, minHeight: 480, show: false, title: 'POS Print Helper', autoHideMenuBar: true, icon: APP_ICON,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    win.removeMenu();
    win.loadFile(path.join(__dirname, 'ui', 'index.html'));
    win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  }
  win.show(); win.focus();
}
function makeTray() {
  tray = new Tray(ICONS.idle());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open POS Print Helper', click: showWindow },
    { type: 'separator' },
    { label: 'Quit', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', showWindow);
}

// ---- what the window asks ----
const cleanPrinters = (input) => Object.fromEntries(Object.entries(input || {}).map(([key, p]) => [String(key), {
  mode: p.mode === 'network' ? 'network' : 'windows',
  name: String(p.name || '').slice(0, 200), host: String(p.host || '').slice(0, 100), port: Math.min(65535, Math.max(1, Number(p.port) || PRINTER_DEFAULTS.port)),
  copies: Math.min(5, Math.max(1, Math.floor(Number(p.copies) || 1))), cut: p.cut !== false, drawer: p.drawer === true,
}]));

async function snapshot() {
  const out = { paired: paired(), serverUrl: cfg.serverUrl, restaurant: cfg.restaurant, deviceName: cfg.deviceName, printers: cfg.printers, status: { ...status, label: LABEL[status.state] }, version: app.getVersion(), update, kitchens: null, system: [] };
  try { out.system = (await win.webContents.getPrintersAsync()).map(p => ({ name: p.name, label: p.displayName || p.name, isDefault: p.isDefault })); } catch { /* the window may be closing */ }
  if (out.paired && api) { try { out.kitchens = await api.config(); } catch (e) { out.kitchensError = e.message; } }
  return out;
}

function handlers() {
  ipcMain.handle('app:state', snapshot);
  // the kitchens change in the POS (a kitchen starts using tickets, one is added): the window asks again now and then
  ipcMain.handle('app:install-update', installUpdate);
  ipcMain.handle('app:kitchens', async () => (api ? api.config() : null));
  ipcMain.handle('app:pair', async (_e, form) => {
    const r = await pair({ serverUrl: form.serverUrl, code: form.code, deviceName: String(form.deviceName || '').slice(0, 40) || 'Print helper' });
    cfg = { ...cfg, serverUrl: r.serverUrl, deviceKey: lockKey(r.deviceKey), restaurant: r.restaurant, deviceName: form.deviceName || 'Print helper', printers: {} };
    save(configFile, cfg); startLoop();
    return snapshot();
  });
  ipcMain.handle('app:unpair', async () => { stopLoop(); cfg = { ...cfg, serverUrl: '', deviceKey: '', restaurant: null, printers: {} }; save(configFile, cfg); status.state = 'idle'; push(); return snapshot(); });
  ipcMain.handle('app:save-printers', async (_e, printers) => { cfg = { ...cfg, printers: cleanPrinters(printers) }; save(configFile, cfg); return snapshot(); });
  ipcMain.handle('app:test', async (_e, key, paper) => {
    const printer = cfg.printers[String(key)] ? { ...PRINTER_DEFAULTS, ...cfg.printers[String(key)] } : null;
    if (!printer) throw new Error('Choose a printer for this kitchen and save first.');
    const testApi = new Api({ serverUrl: cfg.serverUrl, deviceKey: unlockKey(cfg.deviceKey) });
    if (String(key) === 'bill') { await printBill(await testApi.sampleBill(paper === '58mm' ? '58mm' : '80mm'), printer); return true; } // a sample BILL, drawn like a real one
    const sample = await testApi.sample();
    await printPage(sample.html, sample.paper_mm, printer);
    return true;
  });
}

app.whenReady().then(() => {
  configFile = path.join(app.getPath('userData'), 'config.json');
  cfg = load(configFile);
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] }); // only the installed program starts with Windows
  log(`started v${app.getVersion()}`);
  handlers(); makeTray(); startLoop();
  setTimeout(() => { void checkUpdate(); }, 5000); setInterval(() => { void checkUpdate(); }, 6 * 3600000);
  if (!paired() || !process.argv.includes('--hidden')) showWindow();
});
app.on('second-instance', showWindow);
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { /* stay in the tray */ });
