'use strict';
const db = require('../../db/tenant');

const insert = (r) => db.prepare(`
  INSERT INTO deleted_records
    (deleted_at, deleted_by, table_id, table_label, visit_at, order_count, subtotal, bill_total, amount_paid,
     payment_method, order_type, customer_name, customer_phone, customer_gstin, was_edited, edited_at, items_json, invoice_no, reason)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
  .run(r.deletedAt, r.deletedBy, r.tableId, r.tableLabel, r.visitAt, r.orderCount, r.subtotal, r.billTotal, r.amountPaid,
    r.paymentMethod, r.orderType, r.customerName, r.customerPhone, r.customerGstin, r.wasEdited, r.editedAt, r.itemsJson, r.invoiceNo ?? null, r.reason);

const list = (limit) => db.prepare('SELECT * FROM deleted_records ORDER BY id DESC LIMIT ?').all(limit);
/** Deleted bills that had an invoice number and were sold between two UTC instants, in invoice order. */
const invoicedBetween = (lo, hi) => db.prepare('SELECT invoice_no, visit_at, deleted_at, deleted_by, reason FROM deleted_records WHERE invoice_no IS NOT NULL AND visit_at >= ? AND visit_at < ? ORDER BY invoice_no').all(lo, hi);
const deleteAll = () => db.prepare('DELETE FROM deleted_records').run();
const tableLabel = (tableId) => (db.prepare('SELECT label FROM tables WHERE id = ?').get(tableId) || {}).label || null;

module.exports = { insert, list, invoicedBetween, deleteAll, tableLabel };
