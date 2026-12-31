'use strict';
const db = require('../../db/tenant');
const { localDaySql } = require('../../lib/local-time');

const COLUMNS = `note_no, created_at, visit_key, order_id, table_id, table_label, invoice_no, invoice_at, customer_name, customer_gstin, reason, refund_method,
  by_name, approved_by, lines_json, slabs_json, subtotal, discount, charges, taxable, non_gst, cgst, sgst, tax, total`;

const nextNo = () => db.prepare('SELECT COALESCE(MAX(note_no), 0) + 1 AS n FROM credit_notes').get().n;

const insert = (n) => db.prepare(`INSERT INTO credit_notes (${COLUMNS}) VALUES (${COLUMNS.split(',').map(() => '?').join(',')})`).run(
  n.noteNo, n.createdAt, n.visitKey, n.orderId, n.tableId, n.tableLabel, n.invoiceNo, n.invoiceAt, n.customerName, n.customerGstin, n.reason, n.refundMethod,
  n.byName, n.approvedBy, n.linesJson, n.slabsJson, n.subtotal, n.discount, n.charges, n.taxable, n.nonGst, n.cgst, n.sgst, n.tax, n.total);

const forVisit = (visitKey) => db.prepare('SELECT * FROM credit_notes WHERE visit_key = ? ORDER BY note_no').all(visitKey);
const byNo = (noteNo) => db.prepare('SELECT * FROM credit_notes WHERE note_no = ?').get(noteNo);
/** Credit notes dated in [lo, hi) (UTC instants), oldest first. */
const between = (lo, hi) => db.prepare('SELECT * FROM credit_notes WHERE created_at >= ? AND created_at < ? ORDER BY note_no').all(lo, hi);
const recent = (limit) => db.prepare('SELECT * FROM credit_notes ORDER BY note_no DESC LIMIT ?').all(limit);


/** What was refunded in [lo, hi), before tax (`net`, comparable with the sales figures) and with tax (`total`). */
const totalsBetween = (lo, hi) => db.prepare(`
  SELECT COUNT(*) AS count, ROUND(COALESCE(SUM(taxable + non_gst), 0), 2) AS net, ROUND(COALESCE(SUM(total), 0), 2) AS total
  FROM credit_notes WHERE created_at >= ? AND created_at < ?`).get(lo, hi);

/** Cash handed back to guests by credit notes issued in [from, to], tax included: money that physically left the drawer. */
const cashRefundedBetween = (from, to) => db.prepare(
  "SELECT ROUND(COALESCE(SUM(total), 0), 2) AS total FROM credit_notes WHERE refund_method = 'cash' AND created_at >= ? AND created_at <= ?").get(from, to).total;

/** The same per LOCAL day (the day the credit note was issued). */
const dailyBetween = (lo, hi, offset) => db.prepare(`
  SELECT ${localDaySql('created_at', offset)} AS day, ROUND(SUM(taxable + non_gst), 2) AS net, ROUND(SUM(total), 2) AS total, COUNT(*) AS count
  FROM credit_notes WHERE created_at >= ? AND created_at < ? GROUP BY day`).all(lo, hi);

/** The same per way the money was returned (cash, upi, card, cheque). */
const byMethodBetween = (lo, hi) => db.prepare(`
  SELECT refund_method AS method, ROUND(SUM(taxable + non_gst), 2) AS net, COUNT(*) AS count
  FROM credit_notes WHERE created_at >= ? AND created_at < ? GROUP BY refund_method`).all(lo, hi);

/** Map(visit key -> total refunded with tax) for the given visits. */
const totalsOfVisits = (keys) => new Map(db.prepare(`
  SELECT visit_key, ROUND(SUM(total), 2) AS total FROM credit_notes WHERE visit_key IN (SELECT value FROM json_each(?)) GROUP BY visit_key`)
  .all(JSON.stringify(keys)).map(r => [r.visit_key, r.total]));

module.exports = { nextNo, insert, forVisit, byNo, between, recent, totalsBetween, dailyBetween, byMethodBetween, totalsOfVisits, cashRefundedBetween };
