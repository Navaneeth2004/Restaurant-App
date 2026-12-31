'use strict';
/**
 * Turns the rows of a spreadsheet into menu items (the same shape as a menu.json item) and says, row by row, what cannot be added and why.
 * Columns are found by their heading, in any order; extra columns are ignored.
 * Required: Category, Name, Price (Price may be left empty for an item with portions or an open price).
 * Optional: Description, Available, Kitchen, GST, Sold by, Unit, Open price max, Portions, Add-on groups, Stock, Daily start.
 */
const { clip } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const { parseSale } = require('../catalog/menu');
const options = require('../catalog/menu-options');

const MAX_PRICE = 1000000;
const HEADINGS = {
  category: ['category', 'categoryname', 'section'],
  name: ['name', 'item', 'itemname', 'dish'],
  price: ['price', 'rate', 'mrp', 'amount'],
  description: ['description', 'desc', 'details'],
  available: ['available', 'active', 'onmenu', 'instock'],
  kitchen: ['kitchen', 'station', 'kitchenname'],
  gst: ['gst', 'gstrate', 'tax', 'taxrate', 'taxpercent', 'gstpercent'],
  soldBy: ['soldby', 'sellby', 'soldbyweight', 'sale'],
  unit: ['unit', 'uom'],
  openMax: ['openprice', 'openpricemax', 'openmax', 'maxprice', 'highestprice'],
  openMin: ['openpricemin', 'openmin', 'minprice', 'lowestprice'],
  code: ['code', 'shortcode', 'itemcode'],
  portions: ['portions', 'sizes', 'variants', 'portion'],
  addons: ['addongroups', 'addons', 'addon', 'extras'],
  stock: ['stock', 'stockcount', 'count', 'quantity'],
  stockStart: ['dailystart', 'stockstart', 'startcount', 'startofday'],
};
const NO = new Set(['no', 'n', 'false', '0', 'off', 'hidden']);
const NO_GST = new Set(['none', 'no', 'nil', 'exempt', 'nogst', 'non-gst', 'na', 'n/a']);

const key = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** @returns { column: index } for the headings found, or throws a message naming what is missing */
function columns(head) {
  const found = {};
  const seen = head.map(key);
  for (const [name, aliases] of Object.entries(HEADINGS)) {
    const at = seen.findIndex(h => aliases.includes(h));
    if (at >= 0) found[name] = at;
  }
  const missing = ['category', 'name', 'price'].filter(n => found[n] === undefined);
  return { found, missing };
}

/** "Half=120; Full=200@1" -> [{ name, price, portion_factor? }] ("@0.5" says how much stock a portion uses). Throws a sentence for a bad entry. */
function portionsOf(text) {
  return text.split(/[;|\n]/).map(s => s.trim()).filter(Boolean).map((part) => {
    const m = part.match(/^(.+?)\s*[=:]\s*([\d.,]+)\s*(?:@\s*([\d.]+))?$/);
    if (!m) throw new Error(`The portion "${part}" should look like Half=120.`);
    return { name: m[1].trim(), price: Number(m[2].replace(/,/g, '')), ...(m[3] ? { portion_factor: Number(m[3]) } : {}) };
  });
}

const money = (text) => {
  const t = String(text).replace(/[^0-9.\-]/g, '');
  return t === '' || t === '-' ? null : Number(t);
};

/** One row -> { item, warnings }. Throws a sentence when the row cannot become an item. */
function itemOf(cell, groupNames) {
  const name = clip(cell('name'), 80);
  const category = clip(cell('category'), 60);
  if (!name) throw new Error('The item has no name.');
  if (!category) throw new Error('The item has no category.');
  const portions = cell('portions') ? portionsOf(cell('portions')) : [];
  const soldBy = /weight|kg|litre|liter/.test(cell('soldBy').toLowerCase()) ? 'weight' : 'unit';
  const open = cell('openMax') ? money(cell('openMax')) : null;
  let price = money(cell('price'));
  if (price === null) price = open !== null ? 0 : (portions.length ? Math.min(...portions.map(p => p.price)) : null);
  if (price === null || !Number.isFinite(price) || price < 0 || price > MAX_PRICE) throw new Error('The price is missing or not a number.');
  const gst = cell('gst').trim().toLowerCase();
  const item = {
    name, category_name: category, price: round2(price), description: clip(cell('description'), 500),
    available: !NO.has(cell('available').trim().toLowerCase()), kitchen_name: clip(cell('kitchen'), 40) || undefined,
    sold_by: soldBy, unit: soldBy === 'weight' ? (cell('unit').trim().toLowerCase() || 'kg') : undefined,
    open_max: open !== null ? open : undefined, open_min: cell('openMin') ? money(cell('openMin')) : undefined, short_code: cell('code') || undefined, variants: portions,
    tax_mode: NO_GST.has(gst) ? 'none' : 'gst', tax_percent: gst && !NO_GST.has(gst) ? gst.replace('%', '') : undefined,
    addon_groups: cell('addons').split(/[;|]/).map(s => s.trim()).filter(Boolean),
    stock_count: cell('stock') !== '' ? Number(cell('stock')) : undefined, stock_start: cell('stockStart') !== '' ? Number(cell('stockStart')) : undefined,
  };
  parseSale(item);
  if (portions.length) options.cleanVariants(portions);
  const warnings = item.addon_groups.filter(g => !groupNames.has(g.toLowerCase())).map(g => `The add-on group "${g}" does not exist, so it is left out.`);
  return { item, warnings };
}

/**
 * @param table       rows of cells; the first non-empty row is the heading
 * @param have        { categories: Set of lower-case names, groups: Set of lower-case names, exists: (category, name) => boolean }
 * @returns { items, skipped: [{ row, name, reason }], warnings: [{ row, name, text }], categories: [names that do not exist yet] }
 */
function readItems(table, have) {
  const headAt = table.findIndex(r => r.some(c => String(c).trim() !== ''));
  if (headAt < 0) return { fail: 'The file is empty.' };
  const { found, missing } = columns(table[headAt]);
  if (missing.length) return { fail: `The first row needs these headings: ${missing.map(m => m[0].toUpperCase() + m.slice(1)).join(', ')}.` };

  const items = [];
  const skipped = [];
  const warnings = [];
  const listed = new Set();
  const newCategories = new Map();
  table.slice(headAt + 1).forEach((row, i) => {
    if (!row.some(c => String(c).trim() !== '')) return;
    const at = headAt + i + 2;
    const cell = (k) => (found[k] === undefined || row[found[k]] === undefined ? '' : String(row[found[k]]).trim());
    const label = cell('name') || '(no name)';
    try {
      const { item, warnings: w } = itemOf(cell, have.groups);
      const dup = `${item.category_name.toLowerCase()}|${item.name.toLowerCase()}`;
      if (listed.has(dup)) throw new Error('This item is listed twice in the file.');
      if (have.exists(item.category_name, item.name)) throw new Error('This item is already on the menu.');
      listed.add(dup);
      if (!have.categories.has(item.category_name.toLowerCase())) newCategories.set(item.category_name.toLowerCase(), item.category_name);
      items.push(item);
      w.forEach(text => warnings.push({ row: at, name: label, text }));
    } catch (e) { skipped.push({ row: at, name: label, reason: e.message }); }
  });
  return { items, skipped, warnings, categories: [...newCategories.values()] };
}

module.exports = { readItems };
