'use strict';
/** Creates an already-delivered order and puts the table straight into "waiting for bill". */
const { v4: uuidv4 } = require('uuid');
const tx = require('../../db/tenant/tx');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const tables = require('../../repositories/catalog/tables.repo');
const { isParcelId } = require('../../lib/ids');
const { normalizeItems } = require('./order-input');
const priceLists = require('../catalog/price-lists');
const { requireTable, sessionIdForNewOrder } = require('./session');
const replay = require('./replay');
const signedIn = require('../staff/current');

function directBill({ tableId, items, requestId = null }) {
  const table = requireTable(tableId);
  const dup = replay.get(requestId);
  if (dup) return dup;
  const lines = normalizeItems(items, { listId: priceLists.listForTable(table.id) });

  return tx(() => {
    const id = uuidv4();
    const now = new Date().toISOString();
    orders.insert({
      id, table_id: table.id, session_id: sessionIdForNewOrder(table), status: 'delivered',
      created_at: now, delivered_at: now, order_type: isParcelId(table.id) ? 'parcel' : 'dine_in', created_by: signedIn.name(),
    });
    tables.setStatus(table.id, 'waiting_bill');
    for (const line of lines) orderItems.insert(id, line);
    orders.recalcTotal(id);
    const order = orders.withItems(id);
    replay.set(requestId, order);
    return order;
  });
}

module.exports = { directBill };
