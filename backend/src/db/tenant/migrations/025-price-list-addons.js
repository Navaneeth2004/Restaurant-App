'use strict';
/**
 * Add-on prices per price list. A list only stores the add-ons whose price differs; an add-on it does not mention costs its normal price
 * (the same rule as the item and portion prices in `price_list_prices`).
 */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS price_list_addon_prices (
      list_id  INTEGER NOT NULL,
      addon_id INTEGER NOT NULL,
      price    REAL NOT NULL,
      PRIMARY KEY (list_id, addon_id)
    );
  `);
};
