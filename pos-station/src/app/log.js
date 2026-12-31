'use strict';
/** The program's log files (kept small): helper.log for the app, server.log for what the POS server prints. */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const ctx = require('./ctx');

const logFile = () => path.join(app.getPath('userData'), 'helper.log');
const serverLogFile = () => path.join(ctx.dirs.logs, 'server.log');
const MAX_BYTES = 500000;

let waiting = new Map();   // file -> lines not written yet; a chatty server must not slow the window, so they go out together
let timer = null;

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) fs.renameSync(file, `${file}.old`);
  fs.appendFileSync(file, text);
}

/** Writes what is waiting now (also used when the program closes, so the last lines are not lost). */
function flush() {
  clearTimeout(timer); timer = null;
  const batch = waiting; waiting = new Map();
  for (const [file, lines] of batch) { try { write(file, lines.join('')); } catch { /* logging must never stop printing */ } }
}

function log(line) {
  try {
    const file = line.startsWith('server: ') ? serverLogFile() : logFile();
    if (!waiting.has(file)) waiting.set(file, []);
    waiting.get(file).push(`${new Date().toISOString()} ${line}\n`);
    if (!timer) timer = setTimeout(flush, 300);
  } catch { /* logging must never stop printing */ }
}

/** Anything that slips through is written down instead of closing the program. */
function catchAll() {
  process.on('uncaughtException', (e) => { log(`uncaught: ${e && e.stack}`); flush(); });
  process.on('unhandledRejection', (e) => log(`unhandled: ${e && (e.stack || e)}`));
}

module.exports = { log, flush, logFile, serverLogFile, catchAll };
