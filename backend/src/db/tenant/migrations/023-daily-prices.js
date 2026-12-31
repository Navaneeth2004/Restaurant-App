'use strict';
/**
 * Items whose price changes every day (fish, vegetables): the owner marks them, and each morning sets the day's prices on one screen.
 * `price_set_at` is when the price was last set on that screen; an item not set today is "stale" and is flagged to the staff.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'menu_items', 'daily_price', 'INTEGER DEFAULT 0');
  addColumn(db, 'menu_items', 'price_set_at', 'TEXT DEFAULT NULL');
};
