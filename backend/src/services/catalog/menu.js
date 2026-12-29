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

const MAX_PRICE = 1000000;
const MAX_ITEMS = 3000;

const list = () => menu.list();
const byCategory = (catId) => menu.byCategory(catId);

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

/** @param file multer file (or undefined) */
function create(rid, body, file) {
  const discard = () => { if (file) files.removeUpload(rid, file.filename); };
  try {
    const { name, description, price, category_id } = body;
    if (!name || price === undefined || price === '' || !category_id) fail(400, 'name, price, category_id required');
    const categoryId = toInt(category_id);
    if (!categories.byId(categoryId)) fail(400, 'Category not found');
    if (menu.list().length >= MAX_ITEMS) fail(403, `A menu can have at most ${MAX_ITEMS} items.`);
    const id = menu.insert({
      name: clip(name, 80), description: clip(description, 500), price: parsePrice(price), categoryId,
      imagePath: file ? files.publicUrl(rid, file.filename) : null, sortOrder: menu.maxSort(categoryId) + 1,
      kitchenId: parseKitchen(body.kitchen_id),
    });
    if (body.stock_count !== undefined || body.stock_start !== undefined) return update(rid, id, { stock_count: body.stock_count, stock_start: body.stock_start });
    return menu.withCategory(id);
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
      price: newPrice, categoryId, imagePath, kitchenId, stockCount, stockStart,
      available: forced !== null ? forced : available !== undefined ? (available === 'true' || available === true ? 1 : 0) : null,
    });
    return menu.withCategory(id);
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

module.exports = { list, byCategory, create, update, reorder, remove };
