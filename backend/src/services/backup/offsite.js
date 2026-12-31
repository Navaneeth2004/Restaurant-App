'use strict';
/**
 * The second place for the nightly copies (BACKUP_COPY_DIR: a USB drive, or a OneDrive / Google Drive / Dropbox folder that syncs to
 * the cloud). After every nightly copy the new copy is put there too, the same newest BACKUP_KEEP are kept, and the photos folder is
 * mirrored (a photo that is already there is not copied again). If the second place is missing or full the first copy is untouched;
 * the failure is kept for the root console, which turns the warning on.
 */
const fs = require('fs');
const path = require('path');
const cfg = require('../../config/env');

const DONE = /^\d{4}-\d\d-\d\dT[\d-]+$/;
const last = { at: null, error: null };

/** @param dir the finished copy in BACKUP_DIR; never throws */
function mirror(dir) {
  const to = cfg.BACKUP_COPY_DIR;
  if (!to) return;
  try {
    if (to === cfg.BACKUP_DIR) throw new Error('The second copy folder must not be the first one.');
    fs.mkdirSync(to, { recursive: true });
    const target = path.join(to, path.basename(dir));
    fs.cpSync(dir, `${target}.partial`, { recursive: true });
    fs.renameSync(`${target}.partial`, target);
    if (fs.existsSync(cfg.FILES_DIR)) fs.cpSync(cfg.FILES_DIR, path.join(to, 'files'), { recursive: true, force: false, errorOnExist: false });
    const names = fs.readdirSync(to).filter(n => DONE.test(n)).sort();
    if (cfg.BACKUP_KEEP > 0) names.slice(0, -cfg.BACKUP_KEEP).forEach(n => fs.rmSync(path.join(to, n), { recursive: true, force: true }));
    last.at = new Date().toISOString();
    last.error = null;
  } catch (e) {
    last.error = e.message;
    console.error('[Backup] second copy failed:', e.message);
  }
}

/** @returns null when no second place is set, else { dir, at, error } */
const status = () => (cfg.BACKUP_COPY_DIR ? { dir: cfg.BACKUP_COPY_DIR, at: last.at, error: last.error } : null);

module.exports = { mirror, status };
