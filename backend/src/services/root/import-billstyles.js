'use strict';
/** Bill styles in a root export: the designs, who gets them free, and their pictures. Additive like the rest of the import. */
const transfer = require('../../repositories/central/transfer.repo');
const { ASSET_RE, readSpec } = require('../billstyles/spec');
const { rowsOf } = require('./import-zip');

const MAX_PICTURE = 2 * 1024 * 1024;
const MODES = new Set(['free', 'hidden']);

const pictureEntry = (zip, id) => zip.getEntry(`bill-assets/${id}.webp`);
const usableStyle = (r) => typeof r.slug === 'string' && r.slug !== '' && typeof r.name === 'string' && typeof r.spec_json === 'string' && !!readSpec(r.spec_json);
const usableRule = (r) => typeof r.style === 'string' && typeof r.target === 'string' && MODES.has(r.mode);
const usablePicture = (zip, r) => {
  const entry = typeof r.id === 'string' && ASSET_RE.test(r.id) ? pictureEntry(zip, r.id) : null;
  return !!entry && entry.header.size <= MAX_PICTURE;
};

/** The three lists as they sit in the file, with the rows this server could not use left out. */
function readAll(zip) {
  return {
    styles: rowsOf(zip, 'bill-styles.json').filter(usableStyle),
    rules: rowsOf(zip, 'bill-style-rules.json').filter(usableRule),
    pictures: rowsOf(zip, 'bill-assets.json').filter(r => usablePicture(zip, r)),
  };
}

/** Copies pictures, then designs, then rules. Anything that already exists is kept. */
function importBillStyles(zip, result) {
  const { styles, rules, pictures } = readAll(zip);
  for (const p of pictures) {
    const created = typeof p.created_at === 'string' ? p.created_at : new Date().toISOString();
    if (transfer.insertBillAsset(p.id, pictureEntry(zip, p.id).getData(), created)) result.bill_assets.added++; else result.bill_assets.skipped++;
  }
  for (const row of styles) { if (transfer.insertIgnore('bill_styles', row)) result.bill_styles.added++; else result.bill_styles.skipped++; }
  for (const row of rules) { if (transfer.insertIgnore('bill_style_rules', row)) result.bill_style_rules.added++; else result.bill_style_rules.skipped++; }
}

const count = (inFile, skip) => ({ in_file: inFile, add: inFile - skip, skip });

/** What importBillStyles would add and keep. Writes nothing. */
function previewBillStyles(zip) {
  const { styles, rules, pictures } = readAll(zip);
  return {
    bill_styles: count(styles.length, transfer.countExisting('bill_styles', styles)),
    bill_style_rules: count(rules.length, transfer.countExisting('bill_style_rules', rules)),
    bill_assets: count(pictures.length, pictures.filter(p => transfer.hasBillAsset(p.id)).length),
  };
}

module.exports = { importBillStyles, previewBillStyles };
