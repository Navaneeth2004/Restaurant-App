'use strict';
const db = require('../../db/tenant');

const insert = (e) => db.prepare(`
  INSERT INTO bill_events (at, kind, table_id, table_label, session_id, order_id, invoice_no, by_name, approved_by, reason, detail)
  VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
  .run(e.at, e.kind, e.tableId, e.tableLabel, e.sessionId, e.orderId, e.invoiceNo, e.by, e.approvedBy, e.reason, e.detail);

const list = (limit) => db.prepare('SELECT * FROM bill_events ORDER BY id DESC LIMIT ?').all(limit);

/** Everything that happened to one visit (its rounds share a session; an old row without a session is found by its own id). */
const forVisit = (order) => db.prepare(`
  SELECT * FROM bill_events
  WHERE order_id = ? OR (session_id IS NOT NULL AND session_id = ? AND table_id = ?)
  ORDER BY id`).all(order.id, order.session_id, order.table_id);

/** How many times this visit's bill was printed (first print + reprints). */
const countPrints = (order) => db.prepare(`
  SELECT COUNT(*) AS c FROM bill_events
  WHERE kind IN ('print', 'reprint') AND (order_id = ? OR (session_id IS NOT NULL AND session_id = ? AND table_id = ?))`)
  .get(order.id, order.session_id, order.table_id).c;

const tableLabel = (tableId) => (db.prepare('SELECT label FROM tables WHERE id = ?').get(tableId) || {}).label || null;

module.exports = { insert, list, forVisit, countPrints, tableLabel };
