'use strict';
/** Installs one restaurant's database and photos from an export (the database is validated like a normal restore). */
const fs = require('fs');
const os = require('os');
const path = require('path');
const bcrypt = require('bcryptjs');
const cfg = require('../../config/env');
const tenants = require('../../db/tenant/manager');
const inspect = require('../../db/tenant/inspect');
const { randomDigits } = require('../../lib/crypto');
const { pinProblem } = require('../../lib/pin-rules');
const files = require('../files/paths');
const { MAX_ITEM_IMAGE } = require('../files/images');

const dbFile = (id) => `${id}.db`;

function removeDatabaseFiles(id) {
  tenants.close(id);
  tenants.remove(dbFile(id));
}

/** Validates the database bytes and copies them into place. @returns null, or the problem text */
function installDatabase(id, buffer) {
  const stage = path.join(os.tmpdir(), `pos_import_${id}_${Date.now()}.db`);
  try {
    fs.writeFileSync(stage, buffer, { mode: 0o600 });
    if (!inspect.looksLikePosBackup(stage)) return 'the database does not look like a POS database';
    const checked = inspect.validateBackup(stage);
    if (checked.error) return checked.error;
    removeDatabaseFiles(id);
    fs.copyFileSync(stage, path.join(cfg.TENANT_DIR, dbFile(id)));
    return null;
  } finally { try { fs.unlinkSync(stage); } catch (_) { /* already gone */ } }
}

/** A restaurant exported without its data gets a fresh database with a new random admin PIN. @returns the PIN (shown once) */
async function createFresh(id, name) {
  let pin = '4729';
  for (let i = 0; i < 50; i++) { const p = randomDigits(4); if (!pinProblem(p)) { pin = p; break; } }
  removeDatabaseFiles(id);
  tenants.create({ id, restaurantName: name, adminName: 'Admin', adminPinHash: await bcrypt.hash(pin, 10) });
  return pin;
}

/** Copies the restaurant's photos (`files/<id>/<name>` entries). @returns how many */
function installPhotos(id, zip) {
  const prefix = `files/${id}/`;
  let count = 0;
  for (const e of zip.getEntries()) {
    if (e.isDirectory || !e.entryName.startsWith(prefix)) continue;
    const base = path.basename(e.entryName);
    if (!files.isAllowedName(base) || e.header.size > MAX_ITEM_IMAGE) continue;
    fs.writeFileSync(path.join(files.uploadsDir(id), base), e.getData());
    count++;
  }
  return count;
}

function removeInstalled(id) {
  removeDatabaseFiles(id);
  files.removeRestaurantFiles(id);
}

module.exports = { installDatabase, createFresh, installPhotos, removeInstalled };
