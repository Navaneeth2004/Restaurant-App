'use strict';
/** Pictures for bill designs. Only raster pictures are accepted (export Canva/Figma designs as PNG): a picture can never carry a script. */
const sharp = require('sharp');
const { fail } = require('../../lib/http');
const { randomHex } = require('../../lib/crypto');
const repo = require('../../repositories/catalog/bill-assets.repo');
const styles = require('../../repositories/catalog/bill-styles.repo');
const { ASSET_RE } = require('./spec');

const MAX_SIDE = 1200;
const MAX_ASSETS = 40;
const MAX_INPUT_PIXELS = 6000 * 6000;
const GRACE_MS = 3600000;

/** Shrinks to WebP and stores it. @returns { id } */
async function store(buffer) {
  if (repo.count() >= MAX_ASSETS) fail(403, 'There are too many pictures. Delete designs you do not use first.');
  let data;
  try {
    data = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE * 3, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  } catch (_) { return fail(400, 'That file is not a valid picture (use PNG, JPG, WebP or GIF).'); }
  const id = randomHex(12);
  repo.insert(id, data, new Date().toISOString());
  return { id };
}

/** Deletes pictures that no design uses (called after a design is saved or deleted). */
function purgeUnused() {
  const used = new Set();
  for (const row of styles.list()) for (const m of row.spec_json.matchAll(/"asset":"([a-f0-9]{24})"/g)) if (ASSET_RE.test(m[1])) used.add(m[1]);
  repo.deleteUnused([...used], new Date(Date.now() - GRACE_MS).toISOString());
}

const removeAll = () => repo.deleteAll();

module.exports = { store, purgeUnused, removeAll };