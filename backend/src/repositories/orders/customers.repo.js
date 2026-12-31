'use strict';
const db = require('../../db/tenant');

const WITH_BALANCE = `SELECT c.*, COALESCE((SELECT ROUND(SUM(amount), 2) FROM customer_ledger WHERE customer_id = c.id), 0) AS balance FROM customers c`;

const byId = (id) => db.prepare(`${WITH_BALANCE} WHERE c.id = ?`).get(id);
const byPhone = (phone) => db.prepare(`${WITH_BALANCE} WHERE c.phone = ?`).get(phone);
/** Active customers whose name or phone contains `q` (all when empty), newest first. */
const search = (q, limit) => db.prepare(`${WITH_BALANCE} WHERE c.active = 1 AND (? = '' OR LOWER(c.name) LIKE ? OR c.phone LIKE ?) ORDER BY c.id DESC LIMIT ?`)
  .all(q, `%${q.toLowerCase()}%`, `%${q}%`, limit);
/** Everyone who owes money or holds an advance, biggest balance first. */
const withBalance = () => db.prepare(`SELECT * FROM (${WITH_BALANCE}) WHERE balance != 0 ORDER BY balance DESC`).all();

const insert = (c) => db.prepare('INSERT INTO customers (name, phone, credit_limit, note, created_at) VALUES (?, ?, ?, ?, ?)')
  .run(c.name, c.phone, c.creditLimit, c.note, c.createdAt).lastInsertRowid;
const update = (id, c) => db.prepare('UPDATE customers SET name = ?, phone = ?, credit_limit = ?, note = ?, active = ? WHERE id = ?')
  .run(c.name, c.phone, c.creditLimit, c.note, c.active, id);

/** Cash handed over by customers in [from, to] (dues paid and advances taken): money that physically came into the drawer. */
const cashReceivedBetween = (from, to) => db.prepare(
  "SELECT ROUND(COALESCE(SUM(-amount), 0), 2) AS total FROM customer_ledger WHERE kind = 'received' AND method = 'cash' AND at >= ? AND at <= ?").get(from, to).total;

/** Money received from customers in [lo, hi) by payment method: [{ method, total, count }]. */
const receivedByMethod = (lo, hi) => db.prepare(
  "SELECT method, ROUND(SUM(-amount), 2) AS total, COUNT(*) AS count FROM customer_ledger WHERE kind = 'received' AND at >= ? AND at < ? GROUP BY method").all(lo, hi);

const addLedger = (e) => db.prepare(`INSERT INTO customer_ledger (customer_id, at, kind, amount, order_id, invoice_no, method, note, by_name, approved_by)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(e.customerId, e.at, e.kind, e.amount, e.orderId ?? null, e.invoiceNo ?? null, e.method ?? null, e.note ?? null, e.byName ?? null, e.approvedBy ?? null);
const ledgerOf = (id, limit) => db.prepare('SELECT * FROM customer_ledger WHERE customer_id = ? ORDER BY id DESC LIMIT ?').all(id, limit);

module.exports = { byId, byPhone, search, withBalance, insert, update, addLedger, ledgerOf, cashReceivedBetween, receivedByMethod };
