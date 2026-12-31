'use strict';
const db = require('../../db/tenant');

const current = () => db.prepare('SELECT * FROM shifts WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1').get();
const byId = (id) => db.prepare('SELECT * FROM shifts WHERE id = ?').get(id);
const latest = (limit) => db.prepare('SELECT * FROM shifts ORDER BY id DESC LIMIT ?').all(limit);

/** Shifts closed in [lo, hi). */
const closedBetween = (lo, hi) => db.prepare('SELECT * FROM shifts WHERE closed_at >= ? AND closed_at < ? ORDER BY id').all(lo, hi);

const open = (s) => db.prepare(
  'INSERT INTO shifts (opened_at, opened_by, opened_approved_by, opening_float) VALUES (?, ?, ?, ?)')
  .run(s.at, s.by, s.approvedBy, s.float).lastInsertRowid;

const close = (id, s) => db.prepare(`
  UPDATE shifts SET closed_at = ?, closed_by = ?, closed_approved_by = ?, cash_sales = ?, paid_in = ?, paid_out = ?,
    expected_cash = ?, counted_cash = ?, difference = ?, note = ?, khata_cash = ?, cash_refunds = ? WHERE id = ?`)
  .run(s.at, s.by, s.approvedBy, s.cashSales, s.paidIn, s.paidOut, s.expected, s.counted, s.difference, s.note, s.khataCash, s.cashRefunds, id);

const addMove = (m) => db.prepare(
  'INSERT INTO cash_moves (shift_id, at, kind, amount, reason, by_name, approved_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
  .run(m.shiftId, m.at, m.kind, m.amount, m.reason, m.by, m.approvedBy);
const moves = (shiftId) => db.prepare('SELECT * FROM cash_moves WHERE shift_id = ? ORDER BY id').all(shiftId);

/** The rows that carry a visit's payment, closed in [from, to]. One row per visit has `amount_paid`. */
const paymentsBetween = (from, to) => db.prepare(`
  SELECT payment_method, payment_details, amount_paid, change_amount FROM orders
  WHERE status = 'closed' AND amount_paid IS NOT NULL AND closed_at >= ? AND closed_at <= ?`).all(from, to);

module.exports = { current, byId, latest, closedBetween, open, close, addMove, moves, paymentsBetween };
