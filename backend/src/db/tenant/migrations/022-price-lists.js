'use strict';
/**
 * Price lists: the same menu at different prices (AC and non-AC rooms, parcel ...). The menu's own price is the "Standard" list; a list only
 * stores the items whose price differs, so an item it does not mention costs its normal price. A table is on one list; parcel orders use the
 * list named in the setting `parcel_price_list`. variant_id 0 = the item's own price, otherwise the price of that portion.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS price_lists (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS price_list_prices (
      list_id      INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      variant_id   INTEGER NOT NULL DEFAULT 0,
      price        REAL NOT NULL,
      PRIMARY KEY (list_id, menu_item_id, variant_id)
    );
  `);
  addColumn(db, 'tables', 'price_list_id', 'INTEGER DEFAULT NULL');
};
