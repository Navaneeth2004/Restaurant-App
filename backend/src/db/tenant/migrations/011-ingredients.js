'use strict';
/**
 * Raw-material stock. An ingredient never holds a number: its stock is the sum of its stock_movements (+ in, - out), so every change
 * is on record. Quantities are whole numbers in the smallest unit (g, ml, pieces); `unit` is only how they are shown and typed.
 */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT NOT NULL CHECK(unit IN ('kg','g','l','ml','pcs')),
      low_level INTEGER NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ingredients_name ON ingredients(name COLLATE NOCASE) WHERE active = 1;
    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ingredient_id INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      reason TEXT NOT NULL CHECK(reason IN ('opening','purchase','wastage','stocktake','adjustment')),
      unit_cost REAL DEFAULT NULL,
      supplier TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      by_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
    );
    CREATE INDEX IF NOT EXISTS idx_stock_movements_ingredient ON stock_movements(ingredient_id, id);
  `);
};
