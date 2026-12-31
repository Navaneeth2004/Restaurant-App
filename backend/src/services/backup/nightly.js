'use strict';
/**
 * The server's own copy of every database: accounts.db + each restaurant's database, in BACKUP_DIR/<timestamp>/, once a day
 * after BACKUP_HOUR, newest BACKUP_KEEP kept. The same code runs from the CLI (`backup-all`). A copy is written under a
 * ".partial" name and renamed when complete, so a crash never leaves something that looks like a good backup.
 * Photos are not part of it (they live in DATA_DIR/files); BACKUP_COPY_DIR, when set, gets the copies and the photos too (offsite.js).
 */
const fs = require('fs');
const path = require('path');
const cfg = require('../../config/env');
const restaurants = require('../../repositories/central/restaurants.repo');
const { snapshotRestaurant, snapshotCentral } = require('./snapshot');
const offsite = require('./offsite');

const TICK_MS = 15 * 60000;
const RETRY_MS = 60 * 60000;
const DUE_AFTER_MS = 20 * 3600000;       // a new copy is taken when the newest one is older than this
const STALE_AFTER_MS = 36 * 3600000;     // the root console warns beyond this
const DONE = /^\d{4}-\d\d-\d\dT[\d-]+$/;
let failedAt = 0;
let running = false;

const dirSize = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .reduce((s, e) => s + (e.isDirectory() ? dirSize(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);

/** Finished copies in `dest`, oldest first. */
const finished = (dest) => (fs.existsSync(dest) ? fs.readdirSync(dest).filter(n => DONE.test(n)).sort() : []);

/** Windows (and some virus scanners) hold a just-written file for a moment: a rename may need a few tries. */
async function renameWhenFree(from, to) {
  for (let tries = 0; ; tries++) {
    try { return fs.renameSync(from, to); }
    catch (e) { if (tries >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 100)); }
  }
}

/** Takes one copy now. @returns { dir, restaurants } */
async function runBackup(dest = cfg.BACKUP_DIR, keep = cfg.BACKUP_KEEP) {
  fs.mkdirSync(dest, { recursive: true });
  fs.readdirSync(dest).filter(n => n.endsWith('.partial')).forEach(n => fs.rmSync(path.join(dest, n), { recursive: true, force: true }));
  const name = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23).replace('Z', '');   // to the millisecond: two copies never share a name
  const work = path.join(dest, `${name}.partial`);
  fs.mkdirSync(path.join(work, 'tenants'), { recursive: true });
  await snapshotCentral(path.join(work, 'accounts.db'));
  const ids = restaurants.idsAndFiles();
  for (const { id } of ids) await snapshotRestaurant(id, path.join(work, 'tenants', `${id}.db`));
  const dir = path.join(dest, name);
  await renameWhenFree(work, dir);
  if (keep > 0) finished(dest).slice(0, -keep).forEach(n => fs.rmSync(path.join(dest, n), { recursive: true, force: true }));
  if (dest === cfg.BACKUP_DIR) offsite.mirror(dir);
  return { dir, restaurants: ids.length };
}

/** The newest copy, for the root console. @returns { at, size_mb, age_hours, stale, count, dir } (at null when there is none) */
function status(dest = cfg.BACKUP_DIR, now = Date.now()) {
  const names = finished(dest);
  const newest = names[names.length - 1];
  const copy = offsite.status();
  if (!newest) return { at: null, size_mb: 0, age_hours: null, stale: true, count: 0, keep: cfg.BACKUP_KEEP, dir: dest, auto: cfg.BACKUP_AUTO, copy };
  const at = fs.statSync(path.join(dest, newest)).mtime;
  return {
    at: at.toISOString(), size_mb: Math.round(dirSize(path.join(dest, newest)) / 104857.6) / 10,
    age_hours: Math.round((now - at.getTime()) / 360000) / 10, stale: now - at.getTime() > STALE_AFTER_MS,
    count: names.length, keep: cfg.BACKUP_KEEP, dir: dest, auto: cfg.BACKUP_AUTO, copy,
  };
}

/** @returns true when a copy was taken */
async function runIfDue(now = Date.now()) {
  if (running || now - failedAt < RETRY_MS || new Date(now).getHours() < cfg.BACKUP_HOUR) return false;
  const newest = finished(cfg.BACKUP_DIR).pop();
  if (newest && now - fs.statSync(path.join(cfg.BACKUP_DIR, newest)).mtimeMs < DUE_AFTER_MS) return false;
  running = true;
  try { await runBackup(); return true; }
  catch (e) { failedAt = now; console.error('[Backup] nightly copy failed:', e.message); return false; }
  finally { running = false; }
}

function schedule() {
  if (!cfg.BACKUP_AUTO) return;
  setTimeout(() => { runIfDue(); }, 30000).unref();
  setInterval(() => { runIfDue(); }, TICK_MS).unref();
}

/** The copies that hold this restaurant, newest first: [{ name, at }] */
function copiesOf(rid, dest = cfg.BACKUP_DIR) {
  return finished(dest).filter(n => fs.existsSync(path.join(dest, n, 'tenants', `${rid}.db`))).reverse()
    .map(name => ({ name, at: fs.statSync(path.join(dest, name)).mtime.toISOString() }));
}

/** Path of one restaurant's database inside a copy, or null (the name is only ever matched against real folders). */
function copyFile(rid, name, dest = cfg.BACKUP_DIR) {
  return finished(dest).includes(name) && fs.existsSync(path.join(dest, name, 'tenants', `${rid}.db`)) ? path.join(dest, name, 'tenants', `${rid}.db`) : null;
}

module.exports = { runBackup, runIfDue, status, finished, copiesOf, copyFile, schedule };
