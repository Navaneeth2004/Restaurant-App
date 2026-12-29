'use strict';
/** One row per counted menu item per day: what it started with, how many were sold (net of cancels), and when it ran out. */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS item_count_days (
      day TEXT NOT NULL,
      menu_item_id INTEGER NOT NULL,
      start_qty INTEGER NOT NULL,
      sold INTEGER NOT NULL DEFAULT 0,
      sold_out_at TEXT DEFAULT NULL,
      PRIMARY KEY (day, menu_item_id)
    );
  `);
};
