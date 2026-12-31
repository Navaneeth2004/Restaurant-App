'use strict';
/** The helper's own settings, kept in one small JSON file. The device key is stored as given (Electron encrypts it before it gets here). */
const fs = require('fs');
const path = require('path');

/** mode: '' (not chosen yet), 'helper' (printers only), 'server' (runs the POS here), 'both' (runs the POS here and prints from here). */
const STATION_DEFAULTS = { port: 4000, copyDir: '', backupHour: 3, lastIp: '', name: 'restaurant', notice: '' };
const DEFAULTS = { serverUrl: '', deviceKey: '', restaurant: null, deviceName: '', printers: {}, mode: '', theme: 'dark', size: null, updateUrl: '', station: STATION_DEFAULTS };

/** Which printer a ticket or bill uses. Keys: 'none' for the only kitchen, the kitchen id, or 'bill' for customer bills. */
const PRINTER_DEFAULTS = { mode: 'windows', name: '', host: '', port: 9100, copies: 1, cut: true, drawer: false };

function load(file) {
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { ...DEFAULTS, ...saved, station: { ...STATION_DEFAULTS, ...(saved.station || {}) } };
  } catch { return { ...DEFAULTS, station: { ...STATION_DEFAULTS } }; }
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

/** A helper installed before modes existed has no mode saved: it is a printers-only helper. */
const modeOf = (config) => config.mode || (config.serverUrl && config.deviceKey ? 'helper' : '');
const runsServer = (config) => ['server', 'both'].includes(modeOf(config));
const prints = (config) => ['helper', 'both'].includes(modeOf(config));

module.exports = { STATION_DEFAULTS, modeOf, runsServer, prints, DEFAULTS, PRINTER_DEFAULTS, load, save, served, printerFor, jobKey };
