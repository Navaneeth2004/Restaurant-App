'use strict';
/** The one way a picture from a file or zip gets into a restaurant's uploads folder (menu import, legacy import). */
const fs = require('fs');
const path = require('path');
const paths = require('./paths');
const { optimize } = require('./optimize');

const MAX_ITEM_IMAGE = 5 * 1024 * 1024;
const MAX_LOGO_IMAGE = 2 * 1024 * 1024;

/** Shrinks and saves picture bytes under a fresh name (never overwrites). @returns public URL, or null when rejected. Throws 413 over quota. */
async function storeImageBuffer(rid, originalName, buffer, { prefix = 'item', maxBytes = MAX_ITEM_IMAGE } = {}) {
  const base = path.basename(String(originalName));
  if (!paths.isAllowedName(base) || buffer.length > maxBytes) return null;
  paths.assertQuota(rid);
  let data;
  try { data = await optimize(buffer, prefix); } catch (_) { return null; }
  const stored = paths.newName(prefix, '.webp');
  fs.writeFileSync(path.join(paths.uploadsDir(rid), stored), data);
  return paths.publicUrl(rid, stored);
}

/** Copies a picture from another folder (legacy import). @returns public URL, or null when rejected */
async function storeImageFile(rid, sourceFile, opts = {}) {
  try {
    const stat = fs.statSync(sourceFile);
    if (!stat.isFile()) return null;
    return await storeImageBuffer(rid, sourceFile, fs.readFileSync(sourceFile), opts);
  } catch (_) { return null; }
}

module.exports = { storeImageBuffer, storeImageFile, MAX_ITEM_IMAGE, MAX_LOGO_IMAGE };
