'use strict';
const db = require('../../db/tenant');

/** Bills closed in [lo, hi) per person who closed them, and the money taken. One row per visit carries the payment (`amount_paid`). */
const billsClosed = (lo, hi) => db.prepare(`
  SELECT closed_by AS name, COUNT(*) AS bills, ROUND(COALESCE(SUM(amount_paid), 0), 2) AS taken
  FROM orders WHERE status = 'closed' AND amount_paid IS NOT NULL AND closed_at >= ? AND closed_at < ?
  GROUP BY closed_by`).all(lo, hi);

/** Orders taken in [lo, hi) per person. */
const ordersTaken = (lo, hi) => db.prepare(`
  SELECT created_by AS name, COUNT(*) AS orders FROM orders WHERE created_at >= ? AND created_at < ? GROUP BY created_by`).all(lo, hi);

/** The bill-log rows in [lo, hi). */
const events = (lo, hi) => db.prepare('SELECT kind, by_name, approved_by, detail FROM bill_events WHERE at >= ? AND at < ?').all(lo, hi);

module.exports = { billsClosed, ordersTaken, events };
