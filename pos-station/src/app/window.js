'use strict';
/** The window and the tray icon, and what colour and words the tray shows. */
const path = require('path');
const { BrowserWindow, Menu, Tray, nativeImage, nativeTheme } = require('electron');
const { runsServer, prints, save } = require('../core/config');
const ctx = require('./ctx');
const { paired } = require('./secure');

const APP_ICON = path.join(__dirname, '..', '..', 'build', 'icon.png');

function dot(r, g, b) {
  const size = 16; const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const inside = (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 36; const i = (y * size + x) * 4;
    buf.set(inside ? [b, g, r, 255] : [0, 0, 0, 0], i);
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}
const ICONS = { blocked: () => dot(239, 68, 68), online: () => dot(34, 197, 94), offline: () => dot(245, 158, 11), unlinked: () => dot(239, 68, 68), idle: () => dot(113, 113, 122) };
const LEVELS = { ok: () => dot(34, 197, 94), warn: () => dot(245, 158, 11), bad: () => dot(239, 68, 68) };
const WORSE = { ok: 0, warn: 1, bad: 2 };
const LABEL = { online: 'Connected', offline: 'No connection. Retrying, at most every 30 seconds', unlinked: 'Removed from the restaurant. Join again with a new code.', blocked: 'The print helper is not part of this restaurant\'s plan right now. It will start by itself when it is switched on.', idle: 'Not set up yet' };

/** One colour for the whole station: the worst of the server and the printers. */
function overall() {
  const parts = [];
  if (ctx.station) parts.push(ctx.station.level());
  if (prints(ctx.cfg) && paired()) parts.push(ctx.status.state === 'online' ? 'ok' : ctx.status.state === 'unlinked' ? 'bad' : 'warn');
  else if (prints(ctx.cfg)) parts.push('warn');
  return parts.reduce((a, b) => (WORSE[b] > WORSE[a] ? b : a), 'ok');
}

function push() {
  const stationMode = runsServer(ctx.cfg);
  if (ctx.tray) {
    ctx.tray.setImage(stationMode ? LEVELS[overall()]() : (ICONS[ctx.status.state] || ICONS.idle)());
    ctx.tray.setToolTip(stationMode ? `POS Station: ${{ ok: 'all good', warn: 'needs a look', bad: 'a problem' }[overall()]}` : `POS Station: ${LABEL[ctx.status.state] || ''}`);
  }
  if (ctx.win && !ctx.win.isDestroyed()) ctx.win.webContents.send('status', { ...ctx.status, label: LABEL[ctx.status.state] });
}

/** The server side changes often (a check, a restart): tell the window at most a few times a second. */
function pushStation() {
  clearTimeout(ctx.pushTimer);
  ctx.pushTimer = setTimeout(async () => {
    push();
    if (ctx.station && ctx.win && !ctx.win.isDestroyed()) ctx.win.webContents.send('station', await ctx.station.snapshot());
  }, 150);
}

const BACKGROUND = { dark: '#18181b', light: '#f3f4f6' };

/** Dark or light, for the window's own frame and the colour shown before the page has drawn. The page keeps its own copy for its first paint. */
function applyTheme(name) {
  const theme = name === 'light' ? 'light' : 'dark';
  nativeTheme.themeSource = theme;
  if (ctx.cfg.theme !== theme) { ctx.cfg = { ...ctx.cfg, theme }; save(ctx.configFile, ctx.cfg); }
  if (ctx.win && !ctx.win.isDestroyed()) ctx.win.setBackgroundColor(BACKGROUND[theme]);
}

/** Runs `fn` once the page can hear us (it may still be loading when the tray asks for something). */
function whenLoaded(fn) {
  if (ctx.win.webContents.isLoading()) ctx.win.webContents.once('did-finish-load', fn); else fn();
}

function rememberSize() {
  clearTimeout(ctx.sizeTimer);
  ctx.sizeTimer = setTimeout(() => {
    if (!ctx.win || ctx.win.isDestroyed() || ctx.win.isMaximized() || ctx.win.isMinimized()) return;
    const [width, height] = ctx.win.getSize();
    ctx.cfg = { ...ctx.cfg, size: { width, height } }; save(ctx.configFile, ctx.cfg);
  }, 800);
}

function showWindow() {
  const quiet = process.env.STATION_HIDDEN === '1';   // the automatic tests draw the window off the screen so it never pops up
  if (!ctx.win || ctx.win.isDestroyed()) {
    nativeTheme.themeSource = ctx.cfg.theme === 'light' ? 'light' : 'dark';
    const size = ctx.cfg.size || { width: 780, height: 720 };
    ctx.win = new BrowserWindow({
      width: size.width, height: size.height, minWidth: 600, minHeight: 520, show: false, title: 'POS Station', autoHideMenuBar: true, icon: APP_ICON,
      backgroundColor: BACKGROUND[ctx.cfg.theme === 'light' ? 'light' : 'dark'],
      ...(quiet ? { x: -3000, y: -3000, skipTaskbar: true, focusable: false } : {}),   // tests: drawn, but off the screen
      webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    ctx.win.removeMenu();
    ctx.win.loadFile(path.join(__dirname, '..', 'ui', 'index.html'));
    ctx.win.on('close', (e) => { if (!ctx.quitting) { e.preventDefault(); ctx.win.hide(); } });
    ctx.win.on('resize', rememberSize);
    ctx.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  }
  const reveal = () => { if (quiet) { ctx.win.showInactive(); return; } ctx.win.show(); ctx.win.focus(); };
  if (ctx.win.webContents.isLoading()) ctx.win.once('ready-to-show', reveal); else reveal();   // nothing is shown before the first screen is drawn
}

function trayMenu() {
  ctx.tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open POS Station', click: showWindow },
    { label: 'Open the POS in the browser', click: () => ctx.actions.openPos(), visible: runsServer(ctx.cfg) },
    { type: 'separator' },
    { label: 'Quit', click: () => ctx.actions.quit() },
  ]));
}

function makeTray() {
  ctx.tray = new Tray(ICONS.idle());
  trayMenu();
  ctx.tray.on('click', showWindow);
}

module.exports = { LABEL, push, pushStation, showWindow, whenLoaded, applyTheme, trayMenu, makeTray };
