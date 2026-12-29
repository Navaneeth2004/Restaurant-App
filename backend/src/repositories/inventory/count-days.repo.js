'use strict';
const db = require('../../db/tenant');

/** Starts (or restarts) today's row for an item. */
const start = (day, itemId, qty) =>
  db.prepare('INSERT OR REPLACE INTO item_count_days (day, menu_item_id, start_qty, sold, sold_out_at) VALUES (?,?,?,0,NULL)').run(day, itemId, qty);
const ensure = (day, itemId, qty) =>
  db.prepare('INSERT OR IGNORE INTO item_count_days (day, menu_item_id, start_qty) VALUES (?,?,?)').run(day, itemId, qty);
/** `sold` rises with a sale (+) and falls with a cancel (-). `soldOutAt` is set the moment it hits 0 and cleared once it is back above 0. */
const sale = (day, itemId, sold, soldOutAt) => db.prepare(`
  UPDATE item_count_days SET sold = sold + ?, sold_out_at = ? WHERE day = ? AND menu_item_id = ?`)
  .run(sold, soldOutAt, day, itemId);
const soldOutAt = (day, itemId) => (db.prepare('SELECT sold_out_at FROM item_count_days WHERE day = ? AND menu_item_id = ?').get(day, itemId) || {}).sold_out_at || null;
const range = (from, to) => db.prepare(`
  SELECT d.*, m.name FROM item_count_days d LEFT JOIN menu_items m ON m.id = d.menu_item_id WHERE d.day BETWEEN ? AND ? ORDER BY d.day, m.name`).all(from, to);

module.exports = { start, ensure, sale, soldOutAt, range };
