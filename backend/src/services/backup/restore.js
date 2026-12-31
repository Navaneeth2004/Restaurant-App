'use strict';
/** Replaces a restaurant's data from a backup zip (restaurant.db + uploads/). The database is validated in depth first. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const cfg = require('../../config/env');
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const tenants = require('../../db/tenant/manager');
const inspect = require('../../db/tenant/inspect');
const restaurants = require('../../repositories/central/restaurants.repo');
const orders = require('../../repositories/orders/orders.repo');
const limits = require('../restaurants/limits');
const files = require('../files/paths');
const { MAX_ITEM_IMAGE } = require('../files/images');
const { tidyRestoredData } = require('./tidy');

const MAX_ENTRIES = 3000;
const MAX_UNCOMPRESSED = cfg.MAX_RESTORE_MB * 3 * 1024 * 1024;

function readZip(buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch (_) { return fail(400, 'That is not a valid backup file.'); }
  const entries = zip.getEntries();
  if (entries.length > MAX_ENTRIES) fail(400, 'Backup has too many files.');
  if (entries.reduce((s, e) => s + (e.header.size || 0), 0) > MAX_UNCOMPRESSED) fail(400, 'Backup is too large.');
  const dbEntry = zip.getEntry('restaurant.db');
  if (!dbEntry) fail(400, 'Invalid backup — restaurant.db not found');
  return { entries, dbEntry };
}

function restorePhotos(rid, entries) {
  const dir = files.uploadsDir(rid);
  let restored = 0;
  for (const e of entries) {
    if (e.isDirectory || !e.entryName.startsWith('uploads/')) continue;
    const base = path.basename(e.entryName);
    if (!files.isAllowedName(base) || e.header.size > MAX_ITEM_IMAGE) continue;
    const data = e.getData();
    if (data.length > MAX_ITEM_IMAGE) continue;
    files.assertQuota(rid);
    fs.writeFileSync(path.join(dir, base), data);   // keep the original name so photo links stay valid
    restored++;
  }
  return restored;
}

/** The backup must not give the restaurant more staff or tables than its plan allows. */
function assertWithinPlan(rid, stats) {
  const r = restaurants.byId(rid);
  if (!limits.check(r, 'max_staff', Math.max(0, stats.staffActive - 1)).ok) fail(403, 'This backup has more staff accounts than your plan allows.', { code: 'plan_limit' });
  if (!limits.check(r, 'max_ingredients', Math.max(0, stats.ingredients - 1)).ok) fail(403, 'This backup has more ingredients than your plan allows.', { code: 'plan_limit' });
  if (!limits.check(r, 'max_tables', Math.max(0, stats.tables - 1)).ok) fail(403, 'This backup has more tables than your plan allows.', { code: 'plan_limit' });
}

/**
 * Stages the uploaded backup and checks it. `use(staged)` runs while the staged copy exists; the copy is removed afterwards.
 * @returns whatever `use` returns
 */
function withStagedDb(rid, writeStage, use) {
  const stage = path.join(os.tmpdir(), `pos_restore_${rid}_${Date.now()}.db`);
  try {
    writeStage(stage);
    if (!inspect.looksLikePosBackup(stage)) fail(400, 'Invalid backup — this does not look like a POS backup.');
    const checked = inspect.validateBackup(stage);          // integrity, schema, required columns (the staged copy is migrated)
    if (checked.error) fail(400, checked.error);
    assertWithinPlan(rid, checked);
    return use({ stage, backupHigh: inspect.invoiceHigh(stage) });
  } finally {
    try { fs.unlinkSync(stage); } catch (_) { /* already gone */ }
  }
}

function withStagedBackup(rid, buffer, use) {
  const { entries, dbEntry } = readZip(buffer);
  return withStagedDb(rid, (stage) => fs.writeFileSync(stage, dbEntry.getData(), { mode: 0o600 }), (staged) => use({ ...staged, entries }));
}

const liveHigh = (rid) => ctx.run({ restaurantId: rid }, () => orders.invoiceHigh());

/** What a restore would do to the invoice numbers, without changing anything. @returns { invoices_lost, first, last } */
function previewRestore(rid, buffer) {
  return withStagedBackup(rid, buffer, ({ backupHigh }) => {
    const live = liveHigh(rid);
    const lost = live > backupHigh ? ctx.run({ restaurantId: rid }, () => orders.countBillsAbove(backupHigh)) : 0;
    return { invoices_lost: lost, first: lost ? backupHigh + 1 : null, last: lost ? live : null };
  });
}

/**
 * @returns { imagesRestored }
 * The invoice counter never goes back: it stays at the higher of the backup's and the live data's, so a number that was already
 * printed is never issued again (the bills issued after the backup are gone, but their numbers stay used).
 */
function replaceDatabase(rid, stage) {
  const keepHigh = liveHigh(rid);
  const target = path.join(cfg.TENANT_DIR, restaurants.byId(rid).db_file);
  tenants.close(rid);
  for (const suffix of ['-wal', '-shm']) { try { fs.unlinkSync(target + suffix); } catch (_) { /* none */ } }
  fs.copyFileSync(stage, target);

  tenants.get(rid);                  // reopen
  tidyRestoredData(rid);
  ctx.run({ restaurantId: rid }, () => orders.raiseInvoiceSeq(keepHigh));
}

function restoreFromZip(rid, buffer) {
  return withStagedBackup(rid, buffer, ({ stage, entries }) => {
    replaceDatabase(rid, stage);
    return { imagesRestored: restorePhotos(rid, entries) };
  });
}

/**
 * Puts back the photos the live folder is missing from the second place's mirror (BACKUP_COPY_DIR/files/<id>/uploads): after a disk
 * failure the photos exist only there. A photo that is already live is never overwritten. @returns how many were put back
 */
function restorePhotosFromCopy(rid) {
  const from = cfg.BACKUP_COPY_DIR && path.join(cfg.BACKUP_COPY_DIR, 'files', rid, 'uploads');
  if (!from || !fs.existsSync(from)) return 0;
  const dir = files.uploadsDir(rid);
  let restored = 0;
  for (const name of fs.readdirSync(from)) {
    const target = path.join(dir, name);
    const source = path.join(from, name);
    if (!files.isAllowedName(name) || fs.existsSync(target) || !fs.statSync(source).isFile() || fs.statSync(source).size > MAX_ITEM_IMAGE) continue;
    try { files.assertQuota(rid); } catch (_) { break; }
    fs.copyFileSync(source, target);
    restored++;
  }
  return restored;
}

/** Restores one restaurant from a database file of a server copy (nightly/`backup-all`). Same checks and invoice rule as a zip; the photos come back separately (restorePhotosFromCopy). */
function restoreFromDbFile(rid, file) {
  return withStagedDb(rid, (stage) => fs.copyFileSync(file, stage), ({ stage }) => replaceDatabase(rid, stage));
}

module.exports = { restoreFromZip, restoreFromDbFile, restorePhotosFromCopy, previewRestore };
