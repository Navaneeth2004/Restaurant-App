'use strict';
/** A "session" is one dining visit: every order round at a table shares a session_id. */
const { v4: uuidv4 } = require('uuid');
const { fail } = require('../../lib/http');
const orders = require('../../repositories/orders/orders.repo');
const tables = require('../../repositories/catalog/tables.repo');

/** The table, or a 404 when it does not exist / was removed. */
function requireTable(tableId) {
  const table = tableId ? tables.byId(String(tableId)) : null;
  if (!table || table.is_archived) fail(404, 'Table not found');
  return table;
}

/** Occupied table -> join the running visit; empty table -> a brand-new visit. */
function sessionIdForNewOrder(table) {
  if (table.status !== 'empty') return orders.latestSessionId(table.id) || uuidv4();
  return uuidv4();
}

const currentSessionId = (tableId) => orders.latestSessionId(tableId);

/** The visit running at the table right now, or null when the table is empty. */
const liveSessionId = (table) => (table.status === 'empty' ? null : orders.latestSessionId(table.id));

/**
 * Orders queued on a phone while offline carry what the waiter saw (`expect.session_id`). If the table moved on in the
 * meantime (billed, moved, merged, taken by someone else) the order is refused so the waiter decides, never applied blindly.
 */
function assertTableUnchanged(table, expect) {
  if (!expect || typeof expect !== 'object' || expect.force === true) return;
  const seen = expect.session_id || null;
  if (seen !== liveSessionId(table)) {
    fail(409, `${table.label || 'This table'} changed while you were offline. Check it before sending.`, { code: 'table_changed' });
  }
}

module.exports = { requireTable, sessionIdForNewOrder, currentSessionId, liveSessionId, assertTableUnchanged };
