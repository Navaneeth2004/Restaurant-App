'use strict';
/**
 * "Send to kitchen". `items` is a pure ADDITIVE contribution: matching (menu item, note) rows get their
 * quantity increased, the rest are inserted. Existing rows are never deleted here, so two devices adding
 * to the same table at once can never overwrite each other.
 */
const { v4: uuidv4 } = require('uuid');
const tx = require('../../db/tenant/tx');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const tables = require('../../repositories/catalog/tables.repo');
const { isParcelId } = require('../../lib/ids');
const { normalizeItems } = require('./order-input');
const priceLists = require('../catalog/price-lists');
const { requireTable, sessionIdForNewOrder, assertTableUnchanged } = require('./session');
const replay = require('./replay');
const signedIn = require('../staff/current');
const kot = require('../print/kot');
const counts = require('../inventory/counts');
const recipeStock = require('../inventory/recipe-stock');

/** @param source 'staff' (client prices trusted) | 'kiosk' (prices read from the menu) */
function submitOrder({ tableId, items, source = 'staff', requestId = null, expect = null }) {
  const table = requireTable(tableId);
  const dup = replay.get(requestId); // seen before: answer it, apply nothing (checked first, before any stock rule)
  if (dup) return { order: dup, isNew: false, additions: [], replayed: true };
  assertTableUnchanged(table, expect);
  const lines = normalizeItems(items, { authoritative: source === 'kiosk', allowHold: source !== 'kiosk', listId: priceLists.listForTable(table.id) });

  counts.assertEnough(lines);
  const result = tx(() => {
    const done = (r) => { replay.set(requestId, r.order); return r; };
    const active = orders.activeForTable(table.id);
    if (active) {
      for (const line of lines) {
        const row = orderItems.find(active.id, line);
        if (row) orderItems.addQuantity(row.id, line.quantity);
        else orderItems.insert(active.id, line);
      }
      orders.recalcTotal(active.id);
      return done({ order: orders.withItems(active.id), isNew: false, additions: lines });
    }

    const id = uuidv4();
    orders.insert({
      id, table_id: table.id, session_id: sessionIdForNewOrder(table), status: 'active',
      created_at: new Date().toISOString(), order_type: isParcelId(table.id) ? 'parcel' : 'dine_in',
      created_by: source === 'kiosk' ? 'QR customer' : signedIn.name(),
    });
    tables.setStatus(table.id, 'occupied');
    for (const line of lines) orderItems.insert(id, line);
    orders.recalcTotal(id);
    return done({ order: orders.withItems(id), isNew: true, additions: lines });
  });
  counts.afterSubmit(result);
  recipeStock.afterSubmit(result);
  kot.afterSubmit({ ...result, additions: result.additions.filter(l => !l.held) });
  return result;
}

module.exports = { submitOrder };
