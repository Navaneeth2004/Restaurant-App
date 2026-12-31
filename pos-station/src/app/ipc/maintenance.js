'use strict';
/** What the window asks about updating POS Station and moving the restaurant to another computer. */
const { ipcMain } = require('electron');
const updates = require('../local/updates');
const move = require('../local/move');
const ctx = require('../ctx');

function register() {
  ipcMain.handle('station:update-info', () => ({ configured: updates.configured(), update: ctx.update }));
  ipcMain.handle('station:update-check', () => updates.check());
  ipcMain.handle('station:export-move', () => move.exportTo());
  ipcMain.handle('station:pick-move-file', () => move.pickFile());
  ipcMain.handle('station:import-move', (_e, zip) => move.importFrom(String(zip || '')));
}

module.exports = { register };
