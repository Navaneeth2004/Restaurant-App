'use strict';
/** Bill styles backup/move: a zip with bill-styles.json (the designs) + bill-assets/ (the pictures they use). */
const AdmZip = require('adm-zip');
const archiver = require('archiver');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const repo = require('../../repositories/catalog/bill-styles.repo');
const pictures = require('../../repositories/catalog/bill-assets.repo');
const assets = require('../billstyles/assets');
const styles = require('../billstyles/styles');
const { readSpec, ASSET_RE } = require('../billstyles/spec');

const FORMAT = 'pos-bill-styles';
const MAX_ENTRIES = 200, MAX_TOTAL = 40 * 1024 * 1024, MAX_JSON = 2 * 1024 * 1024, MAX_PICTURE = 2 * 1024 * 1024;

const assetIds = (spec) => spec.blocks.filter(b => ASSET_RE.test(String(b.asset))).map(b => b.asset);

/** @returns { filename, archive } — the caller pipes `archive` to the response */
function createStylesArchive() {
  const rows = repo.list().map(r => ({ name: r.name, description: r.description, spec: readSpec(r.spec_json) })).filter(r => r.spec);
  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.append(JSON.stringify({ format: FORMAT, version: 1, exported_at: new Date().toISOString(), styles: rows }, null, 2), { name: 'bill-styles.json' });
  for (const id of new Set(rows.flatMap(r => assetIds(r.spec)))) {
    const row = pictures.get(id);
    if (row) archive.append(row.data, { name: `bill-assets/${id}.webp` });
  }
  archive.finalize();
  return { filename: `bill_styles_${new Date().toISOString().slice(0, 10)}.zip`, archive };
}

function readZip(buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch (_) { return fail(400, 'That is not a valid bill styles file.'); }
  const entries = zip.getEntries();
  if (entries.length > MAX_ENTRIES) fail(400, 'The file has too many entries.');
  if (entries.reduce((s, e) => s + (e.header.size || 0), 0) > MAX_TOTAL) fail(400, 'The file is too large once unpacked.');
  const jsonEntry = zip.getEntry('bill-styles.json');
  if (!jsonEntry || jsonEntry.header.size > MAX_JSON) fail(400, 'ZIP must contain a bill-styles.json that is not too large.');
  let parsed;
  try { parsed = JSON.parse(jsonEntry.getData().toString('utf8')); } catch (_) { return fail(400, 'bill-styles.json is not valid.'); }
  if (!parsed || parsed.format !== FORMAT || !Array.isArray(parsed.styles)) fail(400, 'This is not a bill styles export.');
  return { zip, list: parsed.styles };
}

/** A name that no style here uses yet: "Classic", then "Classic 2", "Classic 3" ... */
function freeName(name) {
  const used = repo.list().map(r => r.name.toLowerCase());
  const taken = (n) => used.includes(n.toLowerCase()) || !!repo.bySlug(styles.slugify(n));
  let n = 1, candidate = name;
  while (taken(candidate)) { n++; candidate = `${clip(name, 56)} ${n}`; }
  return candidate;
}

/** Pictures are shrunk and stored again (never trusted as they come); the map says which new id replaces each old one. */
async function storePictures(zip, ids) {
  const map = new Map();
  for (const id of ids) {
    const entry = zip.getEntry(`bill-assets/${id}.webp`);
    if (!entry || entry.header.size > MAX_PICTURE) continue;
    try { map.set(id, (await assets.store(entry.getData())).id); } catch (_) { /* the style that needs it is skipped below */ }
  }
  return map;
}

/** The picture ids a design in the file names (the design itself is checked later, by styles.create). */
const rawAssetIds = (spec) => (spec && Array.isArray(spec.blocks) ? spec.blocks.map(b => b && b.asset).filter(id => ASSET_RE.test(String(id))) : []);

/** Adds the styles of a bill styles zip. Existing styles are never changed; a name already used gets a number. @returns { added, renamed, skipped: [message] } */
async function importStyles(buffer) {
  const { zip, list } = readZip(buffer);
  const wanted = list.filter(s => s && typeof s === 'object' && typeof s.name === 'string').slice(0, styles.MAX_STYLES);
  const map = await storePictures(zip, new Set(wanted.flatMap(s => rawAssetIds(s.spec))));
  const result = { added: 0, renamed: 0, skipped: [] };
  for (const s of wanted) {
    const original = clip(s.name, 60);
    const name = freeName(original);
    const blocks = s.spec && Array.isArray(s.spec.blocks) ? s.spec.blocks.map(b => (b && map.has(b.asset) ? { ...b, asset: map.get(b.asset) } : b)) : [];
    try { styles.create({ name, description: s.description, spec: { ...s.spec, blocks } }); } catch (e) { result.skipped.push(`${original}: ${e.message}`); continue; }
    result.added++;
    if (name !== original) result.renamed++;
  }
  return result;
}

module.exports = { createStylesArchive, importStyles };
