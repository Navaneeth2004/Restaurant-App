'use strict';
/** The server's own copies (one folder per copy, made by the server every night and by "Back up now"): what exists, how old, how much disk is left. */
const fs = require('fs');
const path = require('path');

const DONE = /^\d{4}-\d\d-\d\dT[\d-]+$/;
const STALE_HOURS = 36;      // the server takes one a day; older than a day and a half means something is wrong
const LOW_DISK_BYTES = 2 * 1024 ** 3;

const dirSize = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .reduce((sum, e) => sum + (e.isDirectory() ? dirSize(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);

/** Finished copies, newest first: [{ name, at, mb }] */
function list(dir) {
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(n => DONE.test(n) && fs.statSync(path.join(dir, n)).isDirectory()).sort().reverse()
    .map(name => ({ name, at: fs.statSync(path.join(dir, name)).mtime.toISOString(), mb: Math.round(dirSize(path.join(dir, name)) / 104857.6) / 10 }));
}

/** Free space of the disk that holds `dir` (or the nearest folder that exists). null when it cannot be read. */
function freeBytes(dir) {
  let at = dir;
  while (at && !fs.existsSync(at)) { const up = path.dirname(at); if (up === at) return null; at = up; }
  try { const s = fs.statfsSync(at); return Number(s.bavail) * Number(s.bsize); } catch { return null; }
}

/** @returns { count, at, ageHours, stale, freeGb, lowDisk } for the main folder */
function status(dir, now = Date.now()) {
  const copies = list(dir);
  const free = freeBytes(dir);
  const at = copies[0] ? Date.parse(copies[0].at) : null;
  return {
    count: copies.length, at: copies[0] ? copies[0].at : null,
    ageHours: at === null ? null : Math.round((now - at) / 360000) / 10,
    stale: at === null || now - at > STALE_HOURS * 3600000,
    freeGb: free === null ? null : Math.round(free / 107374182.4) / 10, lowDisk: free !== null && free < LOW_DISK_BYTES,
  };
}

/** The second place (a USB drive or a OneDrive / Google Drive folder): is it there, and is its newest copy recent? */
function secondPlace(dir, now = Date.now()) {
  if (!dir) return null;
  if (!fs.existsSync(dir)) return { dir, missing: true };
  const s = status(dir, now);
  return { dir, missing: false, count: s.count, at: s.at, stale: s.stale, lowDisk: s.lowDisk };
}

module.exports = { list, status, secondPlace };
