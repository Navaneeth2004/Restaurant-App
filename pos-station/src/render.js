'use strict';
/**
 * Draws a ticket page in a hidden window and prints it. Two ways out:
 *  - a Windows printer (any printer with a driver, USB or network): Chromium prints the page silently on a roll as wide as the paper;
 *  - a network printer: the page is captured as a picture and sent as ESC/POS (see core/escpos.js).
 * This file needs Electron; everything it is given (the page) comes from the POS server, which escapes what staff typed.
 */
const { BrowserWindow, session } = require('electron');
const { withTimeout } = require('./core/with-timeout');

const PX_PER_MM = 96 / 25.4;
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const PRINT_LIMIT_MS = 60000;   // a printer that has gone quiet must not hold every ticket behind it
const STUCK = 'The printer did not answer in time. Check that it is on, has paper, and is not paused in Windows.';

async function openPage(html, widthPx) {
  const win = new BrowserWindow({
    show: false, width: widthPx, height: 300, useContentSize: true, frame: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  try {
    await withTimeout((async () => {
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      await win.webContents.executeJavaScript('document.fonts ? document.fonts.ready.then(() => true) : true');
    })(), 20000, 'The ticket page did not finish loading.');
  } catch (e) { win.destroy(); throw e; }
  return win;
}

const pageHeight = (win) => win.webContents.executeJavaScript('Math.ceil(document.documentElement.scrollHeight)');

/** The ticket as a picture exactly `dots` wide (BGRA pixels), for a network thermal printer. */
async function toBitmap(html, dots, paperMm) {
  const cssWidth = Math.round(paperMm * PX_PER_MM);
  const scale = dots / cssWidth;
  const win = await openPage(html, dots);
  try {
    win.webContents.setZoomFactor(scale);
    await wait(150);
    const height = Math.ceil((await pageHeight(win)) * scale) + 2;
    win.setContentSize(dots, height);
    await wait(150);
    let image = await win.webContents.capturePage({ x: 0, y: 0, width: dots, height });
    if (image.getSize().width !== dots) image = image.resize({ width: dots, quality: 'best' }); // a high-DPI screen captures larger
    const { width, height: h } = image.getSize();
    return { width, height: h, data: image.toBitmap() };
  } finally { win.destroy(); }
}

/** Prints the ticket page on a Windows printer without any window or question. */
async function toWindowsPrinter(html, paperMm, deviceName, copies = 1) {
  const win = await openPage(html, Math.round(paperMm * PX_PER_MM));
  try {
    const heightMm = Math.ceil((await pageHeight(win)) / PX_PER_MM) + 2;
    await withTimeout(new Promise((resolve, reject) => {
      win.webContents.print({
        silent: true, deviceName, printBackground: true, copies: Math.max(1, copies), margins: { marginType: 'none' },
        pageSize: { width: paperMm * 1000, height: Math.max(heightMm, 20) * 1000 },
      }, (ok, reason) => (ok ? resolve() : reject(new Error(reason === 'Invalid deviceName provided' ? `The printer "${deviceName}" is not installed on this computer.` : `Printing failed: ${reason || 'unknown reason'}`))));
    }), PRINT_LIMIT_MS, STUCK);
  } finally { win.destroy(); }
}

// ---- customer bills: the app's own bill page, opened with this helper's device key ----

/** Opens the bill page and waits until it says it is ready (data-bill-ready) or could not load (data-bill-error). */
async function openBill(url, deviceKey, widthPx) {
  const origin = new URL(url).origin;
  const ses = session.fromPartition('bill-helper'); // in memory only
  await ses.cookies.set({ url: origin, name: 'pos_device', value: deviceKey, httpOnly: true, secure: origin.startsWith('https') });
  const win = new BrowserWindow({
    show: false, width: widthPx, height: 300, useContentSize: true, frame: false,
    webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, to) => { if (new URL(to).origin !== origin) e.preventDefault(); });
  try {
    await win.loadURL(url);
    // the bill's CSS is written for paper: lay the page out as paper, whether it is captured or printed
    win.webContents.debugger.attach('1.3');
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { media: 'print' });
    for (let waited = 0; waited < 15000; waited += 150) {
      const s = await win.webContents.executeJavaScript('({ ready: document.documentElement.dataset.billReady === "1", error: document.documentElement.dataset.billError || "" })');
      if (s.error) throw new Error(`The bill could not be loaded: ${s.error}`);
      if (s.ready) return win;
      await wait(150);
    }
    throw new Error('The bill page did not finish loading.');
  } catch (e) { win.destroy(); throw e; }
}

const billHeight = (win) => win.webContents.executeJavaScript('(() => { const r = document.querySelector(".bill-print-area").getBoundingClientRect(); return Math.ceil(r.top + r.height); })()');

/** The bill as a picture exactly `dots` wide (BGRA pixels), for a network thermal printer. */
async function billToBitmap(url, deviceKey, dots, paperMm) {
  const scale = dots / Math.round(paperMm * PX_PER_MM);
  const win = await openBill(url, deviceKey, dots);
  try {
    win.webContents.setZoomFactor(scale);
    await wait(250);
    const height = Math.ceil((await billHeight(win)) * scale) + 4;
    win.setContentSize(dots, height);
    await wait(250);
    let image = await win.webContents.capturePage({ x: 0, y: 0, width: dots, height });
    if (image.getSize().width !== dots) image = image.resize({ width: dots, quality: 'best' });
    const { width, height: h } = image.getSize();
    return { width, height: h, data: image.toBitmap() };
  } finally { win.destroy(); }
}

/** Prints the bill on a Windows printer without any window or question. */
async function billToWindowsPrinter(url, deviceKey, paperMm, deviceName, copies = 1) {
  const win = await openBill(url, deviceKey, Math.round(paperMm * PX_PER_MM));
  try {
    const heightMm = Math.ceil((await billHeight(win)) / PX_PER_MM) + 4;
    await withTimeout(new Promise((resolve, reject) => {
      win.webContents.print({
        silent: true, deviceName, printBackground: true, copies: Math.max(1, copies), margins: { marginType: 'none' },
        pageSize: { width: paperMm * 1000, height: Math.max(heightMm, 30) * 1000 },
      }, (ok, reason) => (ok ? resolve() : reject(new Error(reason === 'Invalid deviceName provided' ? `The printer "${deviceName}" is not installed on this computer.` : `Printing failed: ${reason || 'unknown reason'}`))));
    }), PRINT_LIMIT_MS, STUCK);
  } finally { win.destroy(); }
}

module.exports = { toBitmap, toWindowsPrinter, billToBitmap, billToWindowsPrinter };
