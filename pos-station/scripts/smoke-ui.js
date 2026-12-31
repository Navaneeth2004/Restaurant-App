'use strict';
/** Run with `npx electron scripts/smoke-ui.js <folder> [--joined]`: opens the printers-only window with made-up data and saves a picture of it. */
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');

const out = process.argv[2] || __dirname;
const paired = process.argv.includes('--joined');
const state = {
  paired, serverUrl: 'https://pos.example.com', restaurant: { name: "Subash's Kitchen" }, deviceName: 'Kitchen PC',
  printers: { 1: { mode: 'windows', name: 'XP-80C' }, 2: { mode: 'network', host: '192.168.1.50', port: 9100, copies: 1, cut: true, drawer: false } },
  status: { state: 'online', label: 'Connected', recent: [{ at: new Date().toISOString(), text: 'New order · Table 4: printed', ok: true }, { at: new Date().toISOString(), text: 'CANCELLED · Table 2: Cannot reach the printer at 192.168.1.50: ECONNREFUSED', ok: false }] },
  version: '1.0.0', system: [{ name: 'XP-80C', label: 'XP-80C', isDefault: true }, { name: 'Microsoft Print to PDF', label: 'Microsoft Print to PDF', isDefault: false }],
  kitchens: { output: 'kot', paper_mm: 58, kitchens: [{ id: 1, name: 'Main kitchen', is_main: true, prints: true }, { id: 2, name: 'Drinks', is_main: false, prints: true }, { id: 3, name: 'Grill', is_main: false, prints: false }] },
};
app.on('window-all-closed', () => undefined);
app.whenReady().then(async () => {
  ipcMain.handle('app:state', () => state);
  ipcMain.handle('app:kitchens', () => state.kitchens);
  ipcMain.handle('app:save-printers', () => state);
  ipcMain.handle('station:info', () => ({ mode: 'helper', snapshot: null }));   // the printers-only look
  ipcMain.handle('station:version', () => state.version);
  ipcMain.handle('station:theme', () => undefined);
  const win = new BrowserWindow({ width: 720, height: 780, show: true, webPreferences: { preload: path.join(__dirname, '..', 'src', 'preload.js'), sandbox: true } });
  await win.loadFile(path.join(__dirname, '..', 'src', 'ui', 'index.html'));
  await new Promise(r => setTimeout(r, 800));
  if (process.argv.includes('--toast')) {   // the toast must be in the middle from its first moment, not slide in from the side
    const centre = await win.webContents.executeJavaScript("(async () => { toast('Saved'); const mid = () => { const r = document.getElementById('toast').getBoundingClientRect(); return Math.round((r.left + r.right) / 2 - innerWidth / 2); }; const at = [mid()]; for (let i = 0; i < 6; i += 1) { await new Promise(r => setTimeout(r, 40)); at.push(mid()); } return at; })()");
    console.log('toast distance from the middle (px) over time:', centre.join(', '));
  }
  if (process.argv.includes('--save')) { await win.webContents.executeJavaScript("document.getElementById('save').click()"); await new Promise(r => setTimeout(r, 500)); }
  fs.writeFileSync(path.join(out, paired ? 'ui-joined.png' : 'ui-join.png'), (await win.webContents.capturePage()).toPNG());
  app.exit(0);
});
