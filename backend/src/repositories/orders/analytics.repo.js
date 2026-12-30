'use strict';
/** Read-only queries for advanced analytics. A visit = every round sharing a session; it belongs to the period it was CLOSED in. */
const db = require('../../db/tenant');
const { localDaySql } = require('../../lib/local-time');

const VISIT = 'COALESCE(session_id, id)';
const closed = (alias = '') => `${alias}status = 'closed' AND ${alias}closed_at >= ? AND ${alias}closed_at < ?`;

const totals = (lo, hi) => db.prepare(`
  SELECT COUNT(*) AS visits, COALESCE(SUM(rev), 0) AS revenue, AVG(mins) AS avg_minutes FROM (
    SELECT SUM(total + COALESCE(bill_adjust, 0)) AS rev, MAX(0, (julianday(MAX(closed_at)) - julianday(MIN(created_at))) * 1440) AS mins
    FROM orders WHERE ${closed()} GROUP BY ${VISIT})`).get(lo, hi);

const daily = (lo, hi, offset) => db.prepare(`
  SELECT ${localDaySql('closed_at', offset)} AS day, SUM(total + COALESCE(bill_adjust, 0)) AS revenue, COUNT(DISTINCT ${VISIT}) AS orders
  FROM orders WHERE ${closed()} GROUP BY day ORDER BY day ASC`).all(lo, hi);

/** When each visit started (its first round). */
const visitStarts = (lo, hi) => db.prepare(`
  SELECT MIN(created_at) AS at FROM orders WHERE ${closed()} GROUP BY ${VISIT}`).all(lo, hi).map(r => r.at);

const items = (lo, hi) => db.prepare(`
  SELECT oi.name AS name, SUM(oi.quantity) AS qty, SUM(oi.price * oi.quantity) AS revenue
  FROM orders o JOIN order_items oi ON oi.order_id = o.id
  WHERE ${closed('o.')} GROUP BY oi.name ORDER BY revenue DESC LIMIT 500`).all(lo, hi);

const categories = (lo, hi) => db.prepare(`
  SELECT COALESCE(c.name, 'Other') AS label, SUM(oi.quantity) AS qty, SUM(oi.price * oi.quantity) AS revenue
  FROM orders o JOIN order_items oi ON oi.order_id = o.id
  LEFT JOIN menu_items m ON m.id = oi.menu_item_id LEFT JOIN categories c ON c.id = m.category_id
  WHERE ${closed('o.')} GROUP BY label ORDER BY revenue DESC`).all(lo, hi);

const types = (lo, hi) => db.prepare(`
  SELECT type, COUNT(*) AS count, SUM(rev) AS revenue FROM (
    SELECT COALESCE(MAX(order_type), 'dine_in') AS type, SUM(total + COALESCE(bill_adjust, 0)) AS rev
    FROM orders WHERE ${closed()} GROUP BY ${VISIT}) GROUP BY type`).all(lo, hi);

module.exports = { totals, daily, visitStarts, items, categories, types };
