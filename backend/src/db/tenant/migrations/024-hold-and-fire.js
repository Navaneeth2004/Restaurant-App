'use strict';
/**
 * Hold and fire: a waiter can hold a line (the main course) so the kitchen does not start it; when the guests are ready the waiter fires it.
 * A held line (held = 1) is not shown as "to cook", has no kitchen ticket and cannot be marked ready; firing clears the hold and records when.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'order_items', 'held', 'INTEGER NOT NULL DEFAULT 0');
  addColumn(db, 'order_items', 'fired_at', 'TEXT DEFAULT NULL');
};
