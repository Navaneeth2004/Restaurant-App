'use strict';
/** Moving the restaurant to another computer: make the file on the old one, load it on the new one. The POS is stopped while the files are copied. */
const { app, dialog } = require('electron');
const move = require('../../server/machine/move');
const ctx = require('../ctx');
const lock = require('./lock');
const { ensureStation } = require('../station-control');

/** @returns the path of the zip (on the Desktop) */
async function exportTo() {
  lock.ensure();
  const s = ensureStation();
  const wasRunning = !!(s.sup && s.sup.wanted);
  await s.stop();
  try { return await move.pack({ dataDir: ctx.dirs.data, outDir: process.env.STATION_OUT_DIR || app.getPath('desktop'), name: 'POS-move' }); }
  finally { if (wasRunning) await s.start(); }
}

async function pickFile() {
  const r = await dialog.showOpenDialog(ctx.win, { title: 'Choose the file from the other computer', properties: ['openFile'], filters: [{ name: 'Move file', extensions: ['zip'] }] });
  return r.canceled ? '' : r.filePaths[0];
}

/** Loads a move file. On a computer that already has a restaurant it needs the admin PIN, and the old data is kept beside the new. */
async function importFrom(zip) {
  const s = ensureStation();
  await s.refreshRestaurants();
  if ((s.cache.restaurants || []).length) lock.ensure();
  await move.inspect(zip);   // refuse a wrong file before the POS is stopped
  const wasRunning = !!(s.sup && s.sup.wanted);
  await s.stop();
  let kept;
  try { kept = await move.unpack({ zip, dataDir: ctx.dirs.data }); }
  catch (e) { if (wasRunning) await s.start(); throw e; }
  s.cache.restaurants = null;
  await s.retry();
  const found = (s.cache.restaurants || []).length;
  if (!found) throw new Error('The file was opened, but the POS could not read a restaurant from it. Look at the Status tab.');
  return { restaurants: found, keptAt: kept.keptAt };
}

module.exports = { exportTo, pickFile, importFrom };
