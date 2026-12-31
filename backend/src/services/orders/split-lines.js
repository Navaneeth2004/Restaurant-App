'use strict';
/** Checks and applies how the items of an open visit are shared between the bills of a split. */
const { v4: uuidv4 } = require('uuid');
const { fail } = require('../../lib/http');
const { round2 } = require('../../lib/money');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');

const EPS = 0.0000001;
const COPIED = ['menu_item_id', 'name', 'price', 'note', 'kitchen_id', 'variant_id', 'addons_json', 'tax_percent', 'tax_mode', 'unit', 'portion_factor'];

/**
 * @param parts  request: [{ lines: [{ item_id, quantity }] }]
 * @param items  every item of the open visit
 * @returns per part [{ item, quantity }]; throws 400 unless every item is shared out exactly and every bill has something on it
 */
function assign(parts, items) {
  const byId = new Map(items.map(i => [i.id, i]));
  const given = new Map(items.map(i => [i.id, 0]));
  const result = parts.map((p) => {
    const lines = new Map();
    for (const l of Array.isArray(p && p.lines) ? p.lines : []) {
      const item = byId.get(Number(l && l.item_id));
      const quantity = Number(l && l.quantity);
      if (!item) fail(400, 'One of those items is not on this table.');
      if (!(quantity > 0)) continue;
      lines.set(item.id, round2((lines.get(item.id) || 0) + quantity));
    }
    if (!lines.size) fail(400, 'Every bill of a split needs at least one item.');
    for (const [id, q] of lines) given.set(id, round2(given.get(id) + q));
    return [...lines].map(([id, quantity]) => ({ item: byId.get(id), quantity }));
  });
  for (const i of items) if (Math.abs(given.get(i.id) - i.quantity) > 0.000001) fail(400, `${i.name}: ${given.get(i.id)} of ${i.quantity} were shared out. Every item must go on exactly one bill.`);
  return result;
}

/**
 * Part 0 keeps the visit as it is (less what moved away); every other part gets a visit of its own on the same table.
 * @returns { sessions: [{ rowId, sessionId, subtotal }], removedIds } rowId = a row of that part's visit; removedIds = rounds that emptied out
 */
function carve(rows, parts, now) {
  const first = rows[0];
  const moved = new Map();
  const sessions = parts.map((lines, k) => {
    const subtotal = round2(lines.reduce((s, l) => s + l.item.price * l.quantity, 0));
    if (k === 0) return { rowId: null, sessionId: first.session_id, subtotal };
    const rowId = uuidv4();
    const sessionId = uuidv4();
    orders.insert({ id: rowId, table_id: first.table_id, session_id: sessionId, status: 'delivered', created_at: first.created_at, delivered_at: now, order_type: first.order_type, created_by: first.created_by });
    for (const l of lines) {
      orderItems.insert(rowId, { ...Object.fromEntries(COPIED.map(f => [f, l.item[f]])), quantity: l.quantity });
      moved.set(l.item.id, round2((moved.get(l.item.id) || 0) + l.quantity));
    }
    orders.recalcTotal(rowId);
    return { rowId, sessionId, subtotal };
  });
  const removedIds = [];
  for (const row of rows) {
    for (const it of row.items) {
      const m = moved.get(it.id);
      if (!m) continue;
      const left = round2(it.quantity - m);
      if (left > EPS) orderItems.setQuantity(it.id, left); else orderItems.remove(it.id);
    }
    if (orderItems.countForOrder(row.id) === 0) { orders.deleteById(row.id); removedIds.push(row.id); } else orders.recalcTotal(row.id);
  }
  sessions[0].rowId = rows.find(r => !removedIds.includes(r.id)).id;
  return { sessions, removedIds };
}

module.exports = { assign, carve };
