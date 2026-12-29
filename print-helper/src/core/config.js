'use strict';
/** The helper's own settings, kept in one small JSON file. The device key is stored as given (Electron encrypts it before it gets here). */
const fs = require('fs');
const path = require('path');

const DEFAULTS = { serverUrl: '', deviceKey: '', restaurant: null, deviceName: '', printers: {} };

/** Which printer a ticket or bill uses. Keys: 'none' for the only kitchen, the kitchen id, or 'bill' for customer bills. */
const PRINTER_DEFAULTS = { mode: 'windows', name: '', host: '', port: 9100, copies: 1, cut: true, drawer: false };

function load(file) {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { return { ...DEFAULTS }; }
}

function save(file, config) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2));
  fs.renameSync(tmp, file); // a power cut never leaves half a file
}

/** The printers that are set up (a Windows printer is chosen, or a network address typed): the kitchens this helper serves. */
const usable = (p) => (p.mode === 'network' ? !!p.host : !!p.name);
const served = (config) => Object.entries(config.printers).filter(([, p]) => usable({ ...PRINTER_DEFAULTS, ...p })).map(([key]) => key);
const jobKey = (job) => (job.kind === 'bill' ? 'bill' : (job.kitchen_id === null || job.kitchen_id === undefined ? 'none' : String(job.kitchen_id)));
const printerFor = (config, key) => {
  const p = config.printers[String(key)];
  return p ? { ...PRINTER_DEFAULTS, ...p } : null;
};

module.exports = { DEFAULTS, PRINTER_DEFAULTS, load, save, served, printerFor, jobKey };
