'use strict';
/** Menu items. Photos arrive already stored by the uploader; this module only links/unlinks them. */
const { fail } = require('../../lib/http');
const { clip, toInt, isNum, reorderRows } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const menu = require('../../repositories/catalog/menu.repo');
const categories = require('../../repositories/catalog/categories.repo');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const files = require('../files/paths');
const recipeLines = require('../../repositories/inventory/recipes.repo');
const options = require('./menu-options');
const daily = require('./daily-prices');

const MAX_PRICE = 1000000;
const MAX_ITEMS = 3000;

const list = () => daily.mark(options.attach(menu.list()));
const byCategory = (catId) => daily.mark(options.attach(menu.byCategory(catId)));

function parsePrice(value) {
  const price = parseFloat(value);
  if (!isNum(price) || price < 0 || price > MAX_PRICE) fail(400, `Price must be a number between 0 and ${MAX_PRICE}.`);
  return round2(price);
}

/** null (or empty) = no kitchen of its own, i.e. the main kitchen. */
function parseKitchen(value) {
  if (value === undefined || value === null || value === '') return null;
  const id = toInt(value);
  if (id === null || !kitchens.byId(id)) fail(400, 'Kitchen not found');
  return id;
}

/** '' / null = not counted (null); otherwise a whole number 0..100000. `undefined` = leave as it is. */
function parseCount(value, current) {
  if (value === undefined) return current;
  if (value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100000) fail(400, 'A portion count must be a whole number from 0 to 100000.');
  return n;
}

/**
 * How the item is sold and taxed: a GST rate of its own (empty = the restaurant's rate) or no GST at all, by the unit or by weight
 * (the price is then per kg and the quantity may have decimals), or with a price typed when ordering (from `open_min`, if set, up to `open_max`).
 * It also carries the item's short code (what a waiter types or a scanner reads to add it).
 * `existing` = the saved row when changing an item: fields that were not sent stay as they are.
 */
function parseSale(body, existing = {}) {
  const pick = (k, fallback) => (body[k] === undefined ? fallback : body[k]);
  const taxRaw = pick('tax_percent', existing.tax_percent ?? null);
  let taxPercent = null;
  if (taxRaw !== null && taxRaw !== '') {
    taxPercent = parseFloat(taxRaw);
    if (!isNum(taxPercent) || taxPercent < 0 || taxPercent > 100) fail(400, 'The GST rate of an item must be between 0 and 100.');
  }
  const taxMode = pick('tax_mode', existing.tax_mode || 'gst');
  if (!['gst', 'none'].includes(taxMode)) fail(400, 'Choose GST or no GST for this item.');
  const soldBy = pick('sold_by', existing.sold_by || 'unit');
  if (!['unit', 'weight'].includes(soldBy)) fail(400, 'An item is sold by the unit or by weight.');
  const unitRaw = clip(pick('unit', existing.unit || ''), 8);
  const openRaw = pick('open_max', existing.open_max ?? null);
  let openMax = null;
  if (openRaw !== null && openRaw !== '') {
    openMax = parseFloat(openRaw);
    if (!isNum(openMax) || openMax <= 0 || openMax > MAX_PRICE) fail(400, `The highest price of an open-price item must be between 0.01 and ${MAX_PRICE}.`);
    openMax = round2(openMax);
  }
  if (soldBy === 'weight' && openMax !== null) fail(400, 'An item cannot be both sold by weight and open-price.');
  const minRaw = pick('open_min', existing.open_min ?? null);
  let openMin = null;
  if (minRaw !== null && minRaw !== '') {
    openMin = parseFloat(minRaw);
    if (openMax === null) fail(400, 'The lowest price only applies to an open-price item.');
    if (!isNum(openMin) || openMin <= 0 || openMin >= openMax) fail(400, 'The lowest price of an open-price item must be more than 0 and less than the highest.');
    openMin = round2(openMin);
  }
  const codeRaw = clip(pick('short_code', existing.short_code ?? ''), 12).toUpperCase();
  if (codeRaw && !/^[A-Z0-9]{1,8}$/.test(codeRaw)) fail(400, 'A short code is up to 8 letters or digits, with no spaces.');
  return { tax_percent: taxMode === 'none' ? null : taxPercent, tax_mode: taxMode, sold_by: soldBy, unit: soldBy === 'weight' ? (unitRaw || 'kg') : null, open_max: openMax, open_min: openMin, short_code: codeRaw || null };
}

/** @param file multer file (or undefined) */
function create(rid, body, file) {
  const discard = () => { if (file) files.removeUpload(rid, file.filename); };
  try {
    const { name, description, price, category_id } = body;
    if (!name || price === undefined || price === '' || !category_id) fail(400, 'name, price, category_id required');
    const categoryId = toInt(category_id);
    if (!categories.byId(categoryId)) fail(400, 'Category not found');
    const sale = parseSale(body);
    if (sale.short_code && menu.codeTaken(sale.short_code)) fail(409, `The code ${sale.short_code} is already on another item.`);
    if (menu.list().length >= MAX_ITEMS) fail(403, `A menu can have at most ${MAX_ITEMS} items.`);
    const id = menu.insert({
      name: clip(name, 80), description: clip(description, 500), price: parsePrice(price), categoryId,
      imagePath: file ? files.publicUrl(rid, file.filename) : null, sortOrder: menu.maxSort(categoryId) + 1,
      kitchenId: parseKitchen(body.kitchen_id), sale,
    });
    if (body.stock_count !== undefined || body.stock_start !== undefined) return update(rid, id, { stock_count: body.stock_count, stock_start: body.stock_start });
    return options.attach([menu.withCategory(id)])[0];
  } catch (e) { discard(); throw e; }
}

function update(rid, id, body, file) {
  const discard = () => { if (file) files.removeUpload(rid, file.filename); };
  try {
    const existing = menu.rawById(id);
    if (!existing) fail(404, 'Not found');
    const { name, description, price, category_id, available } = body;

    let imagePath = existing.image_path;
    const categoryId = category_id ? toInt(category_id) : null;
    if (categoryId !== null && !categories.byId(categoryId)) fail(400, 'Category not found');
    const newPrice = price !== undefined && price !== '' ? parsePrice(price) : null;
    const kitchenId = body.kitchen_id === undefined ? existing.kitchen_id : parseKitchen(body.kitchen_id);
    const stockCount = parseCount(body.stock_count, existing.stock_count);
    const stockStart = parseCount(body.stock_start, existing.stock_start);
    const sale = parseSale(body, existing);
    if (sale.short_code && menu.codeTaken(sale.short_code, id)) fail(409, `The code ${sale.short_code} is already on another item.`);
    const countChanged = stockCount !== existing.stock_count;
    // an item with nothing left is Sold Out; giving a sold-out counted item stock puts it back on sale
    const forced = stockCount !== null && countChanged ? (stockCount > 0 ? 1 : 0) : null;

    if (file) {
      if (existing.image_path) files.removeUpload(rid, existing.image_path);
      imagePath = files.publicUrl(rid, file.filename);
    }
    const nextAvailable = forced !== null ? forced : available !== undefined ? (available === 'true' || available === true ? 1 : 0) : null;
    // a person changing availability takes over from the recipe auto sold-out
    if (nextAvailable !== null && nextAvailable !== existing.available) recipeLines.markAuto(id, false);
    menu.update(id, {
      name: name ? clip(name, 80) : null,
      description: description === undefined ? null : clip(description, 500),
      price: newPrice, categoryId, imagePath, kitchenId, stockCount, stockStart, sale,
      available: forced !== null ? forced : available !== undefined ? (available === 'true' || available === true ? 1 : 0) : null,
    });
    return options.attach([menu.withCategory(id)])[0];
  } catch (e) { discard(); throw e; }
}

function reorder(items) {
  const rows = reorderRows(items);
  if (!rows) fail(400, 'items array required');
  menu.reorder(rows);
  return { ok: true };
}

function remove(rid, id) {
  const item = menu.rawById(id);
  if (!item) fail(404, 'Not found');
  if (menu.inOpenOrder(id)) {
    fail(400, 'This item is part of an active or pending order. Cannot delete until those orders are closed.');
  }
  if (item.image_path) files.removeUpload(rid, item.image_path);
  menu.remove(id);
  recipeLines.deleteForDish(id);
  return { success: true };
}

module.exports = { list, byCategory, create, update, reorder, remove, parseSale };
