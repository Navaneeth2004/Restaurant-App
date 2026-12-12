'use strict';
/** Validates the item lines of an order request. */
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const menu = require('../../repositories/catalog/menu.repo');

const MAX_LINES = 100;
const MAX_QTY = 999;

/**
 * Which kitchen makes a line. Staff may send a line to another kitchen than the menu's (`requested`); nothing or an
 * empty value keeps the menu's kitchen. null = the main kitchen.
 */
function kitchenFor(requested, row) {
  if (requested === undefined || requested === null || requested === '') return row.kitchen_id ?? null;
  const id = Number(requested);
  if (!Number.isInteger(id) || !kitchens.byId(id)) fail(400, 'Choose a valid kitchen.');
  return id;
}

/**
 * @param items          request body `items`
 * @param authoritative  true for customer (QR) orders: name, price AND kitchen are read from the menu, never from the client.
 *                       Staff orders must carry the menu's current price too (no silent discounts); the name comes from the menu.
 * @returns [{ menu_item_id, name, price, quantity, note, kitchen_id }]  (kitchen_id null = the main kitchen)
 */
function normalizeItems(items, { authoritative = false } = {}) {
  if (!Array.isArray(items) || !items.length) fail(400, 'items required');
  if (items.length > MAX_LINES) fail(400, `An order can have at most ${MAX_LINES} lines.`);

  return items.map((it) => {
    const menuItemId = Number(it && it.menu_item_id);
    const quantity = parseInt(it && it.quantity, 10);
    if (!Number.isInteger(menuItemId) || menuItemId < 1) fail(400, 'Each item needs a valid menu_item_id.');
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) fail(400, `Quantity must be between 1 and ${MAX_QTY}.`);
    const note = clip(it.note, 200);
    const row = menu.rawById(menuItemId);

    if (authoritative) {
      if (!row || !row.available) fail(400, `${row ? `"${row.name}"` : 'An item'} is not available right now.`);
      return { menu_item_id: menuItemId, name: row.name, price: row.price, quantity, note, kitchen_id: row.kitchen_id ?? null };
    }

    const price = parseFloat(it.price);
    if (!isNum(price) || price < 0) fail(400, 'Each item needs a valid price.');
    if (!row) fail(400, 'An item on this order is no longer on the menu. Refresh the menu and try again.');
    if (Math.abs(round2(price) - round2(row.price)) > 0.004) fail(400, `The price of "${row.name}" has changed. Refresh the menu and try again.`);
    return { menu_item_id: menuItemId, name: row.name, price: row.price, quantity, note, kitchen_id: kitchenFor(it.kitchen_id, row) };
  });
}

module.exports = { normalizeItems };
