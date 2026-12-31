'use strict';
/** One zip to send to support: the logs, the setup check and a few facts about this PC. No passwords, no device keys, no customer data. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const tail = (file, bytes = 300000) => {
  try {
    const size = fs.statSync(file).size;
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(Math.min(size, bytes));
    fs.readSync(fd, buf, 0, buf.length, size - buf.length);
    fs.closeSync(fd);
    return buf.toString('utf8');
  } catch { return ''; }
};

/** What is said about the settings: never a key, never a password. */
const safeSettings = (cfg) => ({ mode: cfg.mode, station: cfg.station, printers: Object.keys(cfg.printers || {}), paired: !!cfg.serverUrl, serverUrl: cfg.serverUrl });

function facts({ version, cfg, snapshot, checks }) {
  return [
    `POS Station ${version}`, `Time: ${new Date().toISOString()}`, `Windows: ${os.release()} (${os.arch()}), ${os.hostname()}`,
    `Memory free: ${Math.round(os.freemem() / 1048576)} MB of ${Math.round(os.totalmem() / 1048576)} MB`,
    '', 'Settings:', JSON.stringify(safeSettings(cfg), null, 2), '', 'Server:', JSON.stringify(snapshot.server || {}, null, 2), '',
    'Setup check:', ...(checks || []).map(c => `  [${c.level}] ${c.label}: ${c.detail}`),
  ].join('\n');
}

/** @returns the zip's path (written to `outDir`) */
function make({ outDir, workDir, appLog, serverLog, version, cfg, snapshot, checks }) {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const folder = path.join(workDir, `pos-support-${stamp}`);
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'about.txt'), facts({ version, cfg, snapshot, checks }));
  fs.writeFileSync(path.join(folder, 'app.log'), tail(appLog));
  fs.writeFileSync(path.join(folder, 'server.log'), tail(serverLog));
  const zip = path.join(outDir, `pos-support-${stamp}.zip`);
  fs.rmSync(zip, { force: true });
  return new Promise((resolve, reject) => {
    execFile('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${folder.replace(/'/g, "''")}\\*' -DestinationPath '${zip.replace(/'/g, "''")}' -Force`],
      { windowsHide: true, timeout: 60000 }, (e) => { fs.rmSync(folder, { recursive: true, force: true }); return e ? reject(new Error('Could not make the zip file.')) : resolve(zip); });
  });
}

module.exports = { make, facts, tail };
