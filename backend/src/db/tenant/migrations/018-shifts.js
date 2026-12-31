'use strict';
/**
 * Cash shifts: one drawer for the restaurant. A shift has an opening float, the cash paid in and out while it runs, and the count at closing
 * against what the app expected. `cash_moves` are the paid-ins and paid-outs of a shift (a purchase from the till, a top-up).
 */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opened_at TEXT NOT NULL, opened_by TEXT, opened_approved_by TEXT, opening_float REAL NOT NULL DEFAULT 0,
      closed_at TEXT, closed_by TEXT, closed_approved_by TEXT,
      cash_sales REAL, paid_in REAL, paid_out REAL, expected_cash REAL, counted_cash REAL, difference REAL, note TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_shifts_opened ON shifts(opened_at);
    CREATE TABLE IF NOT EXISTS cash_moves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shift_id INTEGER NOT NULL REFERENCES shifts(id),
      at TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('in', 'out')), amount REAL NOT NULL,
      reason TEXT NOT NULL, by_name TEXT, approved_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_cash_moves_shift ON cash_moves(shift_id);
  `);
};
