'use strict';
/**
 * Menu items: the lowest price that may be typed for an open-price item (the highest was already there), and a short code the waiter
 * types (or a barcode scanner reads) to add the item. A code is unique in a restaurant, whatever its letter case.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'menu_items', 'open_min', 'REAL DEFAULT NULL');       // only with open_max: the typed price may not be below this
  addColumn(db, 'menu_items', 'short_code', 'TEXT DEFAULT NULL');     // "12", "BRY": upper-case letters and digits
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_short_code ON menu_items(short_code) WHERE short_code IS NOT NULL');
};
