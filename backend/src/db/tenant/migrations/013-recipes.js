'use strict';
/**
 * Optional recipes: what one portion of a dish takes from stock.
 * - recipe_lines: one row per (dish, ingredient), the amount per portion in whole base units (g, ml, pcs).
 * - stock_movements learns two new reasons, 'sale' (ingredients a sent order took) and 'sale_return' (given back when it was cancelled),
 *   and which order line / dish they belong to, so a cancel gives back exactly what that line took. SQLite cannot change a CHECK,
 *   so the table is rebuilt with every existing row kept.
 * - menu_items.auto_off: 1 = this dish was switched to Sold Out by the app because an ingredient ran out (only those are switched back on).
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS recipe_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER NOT NULL,
      ingredient_id INTEGER NOT NULL,
      qty INTEGER NOT NULL CHECK(qty > 0),
      UNIQUE(menu_item_id, ingredient_id)
    );
    CREATE INDEX IF NOT EXISTS idx_recipe_lines_ingredient ON recipe_lines(ingredient_id);

    CREATE TABLE stock_movements_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ingredient_id INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      reason TEXT NOT NULL CHECK(reason IN ('opening','purchase','wastage','stocktake','adjustment','sale','sale_return')),
      unit_cost REAL DEFAULT NULL,
      supplier TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      by_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      order_item_id INTEGER DEFAULT NULL,
      menu_item_id INTEGER DEFAULT NULL,
      FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
    );
    INSERT INTO stock_movements_new (id, ingredient_id, qty, reason, unit_cost, supplier, note, by_name, created_at)
      SELECT id, ingredient_id, qty, reason, unit_cost, supplier, note, by_name, created_at FROM stock_movements;
    DROP TABLE stock_movements;
    ALTER TABLE stock_movements_new RENAME TO stock_movements;
    CREATE INDEX IF NOT EXISTS idx_stock_movements_ingredient ON stock_movements(ingredient_id, id);
    CREATE INDEX IF NOT EXISTS idx_stock_movements_order_item ON stock_movements(order_item_id) WHERE order_item_id IS NOT NULL;
  `);
  addColumn(db, 'menu_items', 'auto_off', 'INTEGER NOT NULL DEFAULT 0');
};
