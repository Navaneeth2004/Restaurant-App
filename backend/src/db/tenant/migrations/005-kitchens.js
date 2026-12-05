'use strict';
/** Several kitchens: stations of one restaurant (food, drinks, ice cream). The "main" kitchen receives every item that has no kitchen of its own. */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS kitchens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      is_main INTEGER NOT NULL DEFAULT 0
    );
  `);
  addColumn(db, 'menu_items', 'kitchen_id', 'INTEGER DEFAULT NULL');   // NULL = the main kitchen
  addColumn(db, 'order_items', 'kitchen_id', 'INTEGER DEFAULT NULL');  // copied from the menu item when the order is made
  addColumn(db, 'order_items', 'ready_at', 'TEXT DEFAULT NULL');       // set when that item's kitchen marks it ready
  db.exec('CREATE INDEX IF NOT EXISTS idx_order_items_kitchen ON order_items(order_id, kitchen_id)');
};
