'use strict';
const db = require('../../db/tenant');
const items = require('./order-items.repo');

const OPEN = "status IN ('active','delivered')";

// ── reads ──
const byId = (id) => db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
function withItems(id) {
  const order = byId(id);
  if (order) order.items = items.forOrder(id);
  return order || null;
}
const listActive = () => items.attachTo(db.prepare("SELECT * FROM orders WHERE status = 'active' ORDER BY created_at ASC").all());
/** The kitchen screen: rounds still being made, plus PAID parcels the kitchen has not handed over yet. */
const listKitchen = () => items.attachTo(db.prepare(
  "SELECT * FROM orders WHERE status = 'active' OR kitchen_pending = 1 ORDER BY created_at ASC").all());
/** The parcel board: parcels still being made, parcels ready and waiting, and ones that became ready since `sinceIso` (a paid parcel is handed over at once). */
const parcelBoard = (sinceIso) => db.prepare(`
  SELECT table_id, status, kitchen_pending, delivered_at, created_at FROM orders
  WHERE table_id GLOB 'P[0-9]*' AND (status IN ('active', 'delivered') OR kitchen_pending = 1 OR (status = 'closed' AND delivered_at >= ?))
  ORDER BY created_at ASC`).all(sinceIso);
const activeForTable = (tableId) => db.prepare("SELECT * FROM orders WHERE table_id = ? AND status = 'active'").get(tableId);
const lastDeliveredForTable = (tableId) =>
  db.prepare("SELECT * FROM orders WHERE table_id = ? AND status = 'delivered' ORDER BY delivered_at DESC LIMIT 1").get(tableId);
const activeIdsForTable = (tableId) => db.prepare("SELECT id FROM orders WHERE table_id = ? AND status = 'active'").all(tableId);
const history = (limit) => items.attachTo(db.prepare("SELECT * FROM orders WHERE status = 'closed' ORDER BY created_at DESC LIMIT ?").all(limit));

// ── sessions (one dining visit = several order rows sharing a session_id) ──
const latestSessionId = (tableId) => (db.prepare(
  `SELECT session_id FROM orders WHERE table_id = ? AND ${OPEN} ORDER BY created_at DESC LIMIT 1`).get(tableId) || {}).session_id || null;
const sessionOrders = (tableId, sessionId) => items.attachTo(db.prepare(
  'SELECT * FROM orders WHERE table_id = ? AND session_id IS ? ORDER BY created_at ASC').all(tableId, sessionId));
const sessionRows = (tableId, sessionId) =>
  db.prepare('SELECT id, created_at, delivered_at, closed_at FROM orders WHERE table_id = ? AND session_id IS ?').all(tableId, sessionId);
const openInSession = (tableId, sessionId) =>
  db.prepare(`SELECT id, total, status, order_type, adjust_json, tax_percent_snapshot FROM orders WHERE table_id = ? AND session_id IS ? AND ${OPEN} ORDER BY created_at, id`).all(tableId, sessionId);
const closedInSession = (tableId, sessionId) =>
  db.prepare("SELECT * FROM orders WHERE table_id = ? AND session_id IS ? AND status = 'closed' ORDER BY created_at ASC").all(tableId, sessionId);
const countOpenAtTable = (tableId) => db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE table_id = ? AND ${OPEN}`).get(tableId).c;
const sessionHasInvoice = (tableId, sessionId) =>
  !!db.prepare('SELECT 1 FROM orders WHERE table_id = ? AND session_id IS ? AND invoice_no IS NOT NULL').get(tableId, sessionId);
const invoiceNoOfSession = (tableId, sessionId) => (db.prepare(
  'SELECT invoice_no FROM orders WHERE table_id = ? AND session_id IS ? AND invoice_no IS NOT NULL LIMIT 1').get(tableId, sessionId) || {}).invoice_no ?? null;
/** Was a bill printed for this visit while it is still open? (a later cancel then needs the admin's approval) */
const billPrintedInSession = (tableId, sessionId) => !!db.prepare(
  `SELECT 1 FROM orders WHERE table_id = ? AND session_id IS ? AND ${OPEN} AND bill_printed_at IS NOT NULL`).get(tableId, sessionId);
const canonicalOfSession = (tableId, sessionId) =>
  db.prepare('SELECT id FROM orders WHERE table_id = ? AND session_id IS ? ORDER BY created_at DESC LIMIT 1').get(tableId, sessionId);

// ── writes ──
const insert = (o) => db.prepare(
  'INSERT INTO orders (id, table_id, session_id, status, created_at, delivered_at, order_type, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  .run(o.id, o.table_id, o.session_id, o.status || 'active', o.created_at, o.delivered_at || null, o.order_type || 'dine_in', o.created_by || null);
const recalcTotal = (id) => db.prepare(
  'UPDATE orders SET total = ROUND((SELECT COALESCE(SUM(ROUND(price * quantity, 2)), 0) FROM order_items WHERE order_id = ?), 2) WHERE id = ?').run(id, id);
const markDelivered = (id, at) => db.prepare("UPDATE orders SET status = 'delivered', delivered_at = ? WHERE id = ?").run(at, id);
/** A paid parcel whose food is still being made stays on the kitchen screen until the kitchen hands it over. */
const holdInKitchen = (tableId, sessionId) => db.prepare(
  "UPDATE orders SET kitchen_pending = 1 WHERE table_id = ? AND session_id IS ? AND status = 'active'").run(tableId, sessionId);
const releaseFromKitchen = (id, at) => db.prepare(
  'UPDATE orders SET kitchen_pending = 0, delivered_at = COALESCE(delivered_at, ?) WHERE id = ?').run(at, id);
/** Re-labels the open rounds of one visit as belonging to another table (and visit): used by table move and merge. */
const moveOpen = (fromTable, fromSession, toTable, toSession) => db.prepare(
  `UPDATE orders SET table_id = ?, session_id = ? WHERE table_id = ? AND session_id IS ? AND ${OPEN}`)
  .run(toTable, toSession, fromTable, fromSession);
const deleteById = (id) => db.prepare('DELETE FROM orders WHERE id = ?').run(id);
const deleteAll = () => db.prepare('DELETE FROM orders').run();

const closeSession = (tableId, sessionId, f) => db.prepare(`
  UPDATE orders SET status = 'closed', customer_name = ?, customer_phone = ?, customer_gstin = ?, order_type = ?,
    tax_percent_snapshot = ?, closed_at = ?, closed_by = ?
  WHERE table_id = ? AND session_id IS ? AND ${OPEN}`)
  .run(f.customerName, f.customerPhone, f.customerGstin, f.orderType, f.taxPercent, f.closedAt, f.closedBy || null, tableId, sessionId);

/** Saves the discount / waived charges / complimentary choice on the FIRST open row of the visit (null clears it). */
function setAdjust(tableId, sessionId, json) {
  db.prepare(`UPDATE orders SET adjust_json = NULL WHERE table_id = ? AND session_id IS ? AND ${OPEN}`).run(tableId, sessionId);
  if (json === null) return;
  const first = db.prepare(`SELECT id FROM orders WHERE table_id = ? AND session_id IS ? AND ${OPEN} ORDER BY created_at, id LIMIT 1`).get(tableId, sessionId);
  if (first) db.prepare('UPDATE orders SET adjust_json = ? WHERE id = ?').run(json, first.id);
}
/** Closing: the worked-out adjustment and its net effect before tax (charges - discount) go on the row that carries the invoice. */
function writeAdjust(id, tableId, sessionId, json, billAdjust) {
  db.prepare('UPDATE orders SET adjust_json = NULL, bill_adjust = 0 WHERE table_id = ? AND session_id IS ?').run(tableId, sessionId);
  db.prepare('UPDATE orders SET adjust_json = ?, bill_adjust = ? WHERE id = ?').run(json, billAdjust, id);
}

const setPaymentOnClose = (id, f) => db.prepare(
  'UPDATE orders SET payment_method = ?, payment_details = ?, change_amount = ?, amount_paid = ? WHERE id = ?')
  .run(f.method, f.details, f.change, f.amountPaid, id);

/**
 * The next invoice number. A counter kept in settings (never derived from existing rows alone), so a number is never
 * issued twice even after the visit that held the highest number was deleted or the data was reset.
 */
function nextInvoiceNo() {
  const n = invoiceHigh() + 1;
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('invoice_seq', ?)").run(String(n));
  return n;
}
/** The highest invoice number ever issued here: the counter, or the highest number on a bill if that is higher. */
function invoiceHigh() {
  const cur = db.prepare("SELECT value FROM settings WHERE key = 'invoice_seq'").get();
  const max = db.prepare('SELECT COALESCE(MAX(invoice_no), 0) AS n FROM orders').get().n;
  return Math.max(cur ? parseInt(cur.value, 10) || 0 : 0, max);
}
/** Never lowers the counter. */
function raiseInvoiceSeq(n) {
  if (n > invoiceHigh()) db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('invoice_seq', ?)").run(String(n));
}
/** When the newest order round was sent (null when there is none yet). */
const lastOrderAt = () => db.prepare('SELECT MAX(created_at) AS at FROM orders').get().at;
const countBillsAbove = (n) => db.prepare('SELECT COUNT(*) AS c FROM orders WHERE invoice_no > ?').get(n).c;
const markBillPrinted = (tableId, sessionId, at, total) => db.prepare(
  `UPDATE orders SET bill_printed_at = ?, bill_printed_total = ? WHERE table_id = ? AND session_id IS ? AND ${OPEN}`).run(at, total, tableId, sessionId);
/** A bill added afterwards ("Add missed bill"): one finished row, dated now. */
const insertLate = (o) => db.prepare(`
  INSERT INTO orders (id, table_id, session_id, status, created_at, delivered_at, closed_at, order_type, customer_name, customer_phone, customer_gstin,
    tax_percent_snapshot, late_note, created_by, closed_by)
  VALUES (?, ?, ?, 'closed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  .run(o.id, o.tableId, o.sessionId, o.at, o.at, o.at, o.orderType, o.customerName, o.customerPhone, o.customerGstin, o.taxPercent, o.lateNote, o.by, o.by);
const setInvoiceNo = (id, n) => db.prepare('UPDATE orders SET invoice_no = ? WHERE id = ?').run(n, id);

/** Edit of payment/customer info on the session's main row (admin, after closing). */
const editPayment = (id, f) => db.prepare(`
  UPDATE orders SET payment_method = ?, payment_details = ?, change_amount = ?,
    customer_name = COALESCE(?, customer_name), customer_phone = COALESCE(?, customer_phone),
    customer_gstin = COALESCE(?, customer_gstin), amount_paid = ?, order_type = COALESCE(?, order_type), edited_at = ?
  WHERE id = ?`)
  .run(f.method, f.details, f.change, f.customerName, f.customerPhone, f.customerGstin, f.amountPaid, f.orderType, f.editedAt, id);

/** A visit has ONE order type: keep every round in step (reports read it from the first round). */
const setOrderTypeForSession = (tableId, sessionId, type) =>
  db.prepare('UPDATE orders SET order_type = ? WHERE table_id = ? AND session_id IS ?').run(type, tableId, sessionId);

/** After an edit, the other rows of the session must not carry payment data (it lives on one row only). */
const clearPaymentElsewhere = (tableId, sessionId, keepId) => db.prepare(`
  UPDATE orders SET payment_method = NULL, payment_details = NULL, change_amount = 0, amount_paid = NULL
  WHERE table_id = ? AND session_id IS ? AND id != ?`).run(tableId, sessionId, keepId);

module.exports = {
  byId, withItems, listActive, listKitchen, parcelBoard, holdInKitchen, releaseFromKitchen, activeForTable, lastDeliveredForTable, activeIdsForTable, history,
  latestSessionId, sessionOrders, sessionRows, openInSession, closedInSession, countOpenAtTable,
  sessionHasInvoice, canonicalOfSession, insert, recalcTotal, markDelivered, deleteById, deleteAll,
  closeSession, setPaymentOnClose, nextInvoiceNo, setInvoiceNo, editPayment, setOrderTypeForSession,
  clearPaymentElsewhere, moveOpen, invoiceNoOfSession, billPrintedInSession, invoiceHigh, raiseInvoiceSeq, countBillsAbove,
  markBillPrinted, insertLate, setAdjust, writeAdjust, lastOrderAt,
};
