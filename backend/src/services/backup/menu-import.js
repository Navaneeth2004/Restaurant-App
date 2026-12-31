'use strict';
/** Imports a menu.zip (or a plain JSON body). Existing categories/items/kitchens are never changed; only new ones are added. */
const path = require('path');
const AdmZip = require('adm-zip');
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const categories = require('../../repositories/catalog/categories.repo');
const kitchenRepo = require('../../repositories/catalog/kitchens.repo');
const menu = require('../../repositories/catalog/menu.repo');
const optionsRepo = require('../../repositories/catalog/menu-options.repo');
const options = require('../catalog/menu-options');
const kitchenService = require('../catalog/kitchens');
const { parseSale } = require('../catalog/menu');
const images = require('../files/images');

const MAX_CATEGORIES = 200, MAX_ITEMS = 5000, MAX_ENTRIES = 6000, MAX_IMAGES = 2000;
const MAX_TOTAL = 100 * 1024 * 1024;
const MAX_JSON = 5 * 1024 * 1024;
const MAX_PRICE = 1000000;

/** Reads the zip and stores ONLY the photos that an item refers to (each shrunk). @returns { categories, items, imageMap, imagesImported } */
async function readZip(rid, buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch (_) { return fail(400, 'That is not a valid menu file.'); }
  const entries = zip.getEntries();
  if (entries.length > MAX_ENTRIES) fail(400, 'The file has too many entries.');
  if (entries.reduce((s, e) => s + (e.header.size || 0), 0) > MAX_TOTAL) fail(400, 'The menu file is too large once unpacked.');
  const jsonEntry = zip.getEntry('menu.json');
  if (!jsonEntry) fail(400, 'ZIP must contain menu.json');
  if (jsonEntry.header.size > MAX_JSON) fail(400, 'menu.json is too large.');
  let parsed;
  try { parsed = JSON.parse(jsonEntry.getData().toString('utf8')); } catch (_) { return fail(400, 'menu.json is not valid.'); }

  const wanted = new Set((Array.isArray(parsed.items) ? parsed.items : [])
    .map(i => (i && i.image_path ? path.basename(String(i.image_path)) : null)).filter(Boolean));

  const imageMap = {};
  let imagesImported = 0;
  for (const e of entries) {
    if (e.isDirectory || !e.entryName.startsWith('images/')) continue;
    const original = path.basename(e.entryName);
    if (!wanted.has(original) || imageMap[original] || imagesImported >= MAX_IMAGES) continue;
    if (e.header.size > images.MAX_ITEM_IMAGE) continue;
    const data = e.getData();
    if (data.length > images.MAX_ITEM_IMAGE) continue;
    const url = await images.storeImageBuffer(rid, original, data);
    if (url) { imageMap[original] = url; imagesImported++; }
  }
  return { categories: parsed.categories, items: parsed.items, kitchens: parsed.kitchens, groups: parsed.add_on_groups, imageMap, imagesImported };
}

/** The kitchen an item goes to: an existing one with that name, else a new one (when the plan allows), else the main kitchen (null). */
function kitchenFor(name, results) {
  const clean = clip(name, 40);
  if (!clean) return null;
  const have = kitchenRepo.byName(clean);
  if (have) return have.id;
  try {
    const made = kitchenService.create(clean);
    results.kitchens_added++;
    return made.id;
  } catch (_) { return null; }
}

/** A whole number 0..100000, otherwise null (a bad or missing count simply means not counted). */
const wholeOrNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 100000 ? v : null);
const countsOn = () => require('../inventory/counts').enabled();

/** Add-on groups of the file that this restaurant does not have yet (by name). Existing groups are never changed. @returns Map of lower-case name -> id */
function insertGroups(list, results) {
  const have = new Map(optionsRepo.groups().map(g => [g.name.toLowerCase(), g.id]));
  for (const g of Array.isArray(list) ? list : []) {
    const name = clip(g && g.name, 40);
    if (!name || have.has(name.toLowerCase())) continue;
    try {
      have.set(name.toLowerCase(), options.saveGroup(null, { name, required: g.required, multiple: g.multiple, addons: Array.isArray(g.addons) ? g.addons : [] }).id);
      results.groups_added++;
    } catch (_) { /* a group that is not valid, or one too many for the plan, is left out; items just do not offer it */ }
  }
  return have;
}

/** The item's GST/selling options and portions, or null when the file's values are not valid (the item is then skipped, not half-added). */
function optionsOf(item) {
  try {
    const sale = parseSale(item);
    if (sale.short_code && menu.codeTaken(sale.short_code)) sale.short_code = null;     // codes are unique: the first item keeps it
    return { sale, variants: Array.isArray(item.variants) && item.variants.length ? options.cleanVariants(item.variants) : [] };
  } catch (_) { return null; }
}

function insertAll({ categories: cats, items, imageMap, groups }, results) {
  const byName = {};
  categories.list().forEach(c => { byName[c.name.toLowerCase()] = c.id; });
  let order = categories.maxSort();
  for (const c of cats) {
    const name = clip(c && c.name, 60);
    if (!name || byName[name.toLowerCase()]) continue;
    byName[name.toLowerCase()] = categories.insert(name, ++order);
    results.categories_added++;
  }
  const groupIds = insertGroups(groups, results);
  for (const item of items) {
    const name = clip(item && item.name, 80);
    const price = Number(item && item.price);
    const catId = byName[clip(item && item.category_name, 60).toLowerCase()];
    if (!name || !Number.isFinite(price) || price < 0 || price > MAX_PRICE || !catId || menu.existsByName(name, catId)) { results.items_skipped++; continue; }
    const extra = optionsOf(item);
    if (!extra) { results.items_skipped++; continue; }
    const stockCount = wholeOrNull(item.stock_count);
    const id = menu.insert({
      name, description: clip(item.description, 500), price: round2(price), categoryId: catId, available: item.available ? 1 : 0,
      imagePath: item.image_path ? (imageMap[path.basename(String(item.image_path))] || null) : null,
      sortOrder: menu.maxSort(catId) + 1, kitchenId: kitchenFor(item.kitchen_name, results), sale: extra.sale,
    });
    extra.variants.forEach((v, i) => optionsRepo.insertVariant(id, v, i));
    for (const gname of Array.isArray(item.addon_groups) ? item.addon_groups : []) {
      const gid = groupIds.get(clip(gname, 40).toLowerCase());
      if (gid) optionsRepo.link(id, gid);
    }
    const stockStart = wholeOrNull(item.stock_start);
    if (countsOn() && (stockCount !== null || stockStart !== null)) menu.setCounts(id, stockCount, stockStart);
    results.items_added++;
  }
}

/** @param source { buffer } for a zip upload, or { body } for JSON */
async function importMenu(rid, source) {
  const data = source.buffer
    ? await readZip(rid, source.buffer)
    : { categories: source.body && source.body.categories, items: source.body && source.body.items, groups: source.body && source.body.add_on_groups, imageMap: {}, imagesImported: 0 };

  if (!Array.isArray(data.categories) || !Array.isArray(data.items)) fail(400, 'Invalid menu file — missing categories or items.');
  if (data.categories.length > MAX_CATEGORIES || data.items.length > MAX_ITEMS) fail(400, 'The menu file is too large.');

  const results = { categories_added: 0, kitchens_added: 0, groups_added: 0, items_added: 0, items_skipped: 0, images_imported: data.imagesImported };
  tx(() => insertAll(data, results));
  return results;
}

module.exports = { importMenu };
