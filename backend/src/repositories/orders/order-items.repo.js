'use strict';
const db = require('../../db/tenant');

const forOrder = (orderId) => db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
/** The line of this round that a new line of the SAME kind adds to (same item, portion, add-ons, note, kitchen and price). */
const find = (orderId, line) => db.prepare(`
  SELECT id FROM order_items WHERE order_id = ? AND menu_item_id = ? AND note = ? AND kitchen_id IS ?
    AND variant_id IS ? AND addons_json IS ? AND price = ? AND held = ?`)
  .get(orderId, line.menu_item_id, line.note, line.kitchen_id ?? null, line.variant_id ?? null, line.addons_json ?? null, line.price, line.held ? 1 : 0);
const byIdInOrder = (id, orderId) => db.prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ?').get(id, orderId);
/** More of an item reopens it for its kitchen (it is no longer "ready"). */
const addQuantity = (id, qty) => db.prepare('UPDATE order_items SET quantity = quantity + ?, ready_at = NULL WHERE id = ?').run(qty, id);
const insert = (orderId, it) =>
  db.prepare(`INSERT INTO order_items (order_id, menu_item_id, name, price, quantity, note, kitchen_id,
      variant_id, addons_json, tax_percent, tax_mode, unit, portion_factor, held) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(orderId, it.menu_item_id, it.name, it.price, it.quantity, it.note || '', it.kitchen_id ?? null,
      it.variant_id ?? null, it.addons_json ?? null, it.tax_percent ?? null, it.tax_mode || 'gst', it.unit ?? null, it.portion_factor ?? 1, it.held ? 1 : 0);
const setQuantity = (id, qty) => db.prepare('UPDATE order_items SET quantity = ? WHERE id = ?').run(qty, id);
const remove = (id) => db.prepare('DELETE FROM order_items WHERE id = ?').run(id);
const removeForOrder = (orderId) => db.prepare('DELETE FROM order_items WHERE order_id = ?').run(orderId);
const countForOrder = (orderId) => db.prepare('SELECT COUNT(*) AS c FROM order_items WHERE order_id = ?').get(orderId).c;
const removeAll = () => db.prepare('DELETE FROM order_items').run();

/** A kitchen marks its not-yet-ready items of one order ready (items without a kitchen belong to the main kitchen). */
const markKitchenReady = (orderId, kitchenId, isMain, at) => db.prepare(
  'UPDATE order_items SET ready_at = ? WHERE order_id = ? AND ready_at IS NULL AND held = 0 AND (kitchen_id = ? OR (kitchen_id IS NULL AND ? = 1))')
  .run(at, orderId, kitchenId, isMain ? 1 : 0);
/** Has the kitchen marked this line (or, without `itemId`, any line of the round) ready? */
const anyReady = (orderId, itemId) => !!db.prepare(`SELECT 1 FROM order_items WHERE order_id = ? AND ready_at IS NOT NULL AND (? IS NULL OR id = ?)`)
  .get(orderId, itemId, itemId);
/** The held lines of a round (all of them, or just `itemIds`). */
const heldOf = (orderId, itemIds) => db.prepare('SELECT * FROM order_items WHERE order_id = ? AND held = 1').all(orderId).filter(i => !itemIds || itemIds.includes(i.id));
const fire = (id, at) => db.prepare('UPDATE order_items SET held = 0, fired_at = ? WHERE id = ?').run(at, id);
const countNotReady = (orderId) => db.prepare('SELECT COUNT(*) AS c FROM order_items WHERE order_id = ? AND ready_at IS NULL').get(orderId).c;

/** Items of many orders in ONE query, grouped by order id (replaces per-order lookups). */
function forOrders(orderIds) {
  const grouped = new Map(orderIds.map(id => [id, []]));
  if (!orderIds.length) return grouped;
  const rows = db.prepare('SELECT * FROM order_items WHERE order_id IN (SELECT value FROM json_each(?)) ORDER BY id')
    .all(JSON.stringify(orderIds));
  for (const r of rows) grouped.get(r.order_id).push(r);
  return grouped;
}

/** Sets `.items` on every order in the list (mutates and returns it). */
function attachTo(orders) {
  const grouped = forOrders(orders.map(o => o.id));
  for (const o of orders) o.items = grouped.get(o.id) || [];
  return orders;
}

const totalQuantity = (orderIds) => !orderIds.length ? 0 : (db.prepare(
  'SELECT SUM(quantity) AS q FROM order_items WHERE order_id IN (SELECT value FROM json_each(?))').get(JSON.stringify(orderIds)).q || 0);

module.exports = {
  forOrder, find, byIdInOrder, addQuantity, insert, setQuantity, remove, removeForOrder, countForOrder, removeAll,
  forOrders, attachTo, totalQuantity, markKitchenReady, countNotReady, anyReady, heldOf, fire,
};
