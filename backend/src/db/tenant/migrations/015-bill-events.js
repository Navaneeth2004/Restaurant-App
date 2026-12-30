'use strict';
/**
 * The permanent log of what happens to bills (edits, deletions, late entries, prints, reprints, cancels after printing, short payments),
 * the moment a bill was printed (so a later cancel needs approval), a "late entry" note on a bill added afterwards, and the reason for a deletion.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'orders', 'bill_printed_at', 'TEXT DEFAULT NULL');
  addColumn(db, 'orders', 'bill_printed_total', 'REAL DEFAULT NULL');
  addColumn(db, 'orders', 'late_note', 'TEXT DEFAULT NULL');           // JSON { reason, sale_date } on a bill added with "Add missed bill"
  addColumn(db, 'deleted_records', 'reason', 'TEXT DEFAULT NULL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS bill_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL,
      kind TEXT NOT NULL,            -- print | reprint | edit | delete | late_entry | cancel_after_print | short_paid
      table_id TEXT, table_label TEXT, session_id TEXT, order_id TEXT, invoice_no INTEGER,
      by_name TEXT, approved_by TEXT, reason TEXT,
      detail TEXT                    -- JSON: the figures (before/after, totals, items)
    );
    CREATE INDEX IF NOT EXISTS idx_bill_events_visit ON bill_events(table_id, session_id);
    CREATE INDEX IF NOT EXISTS idx_bill_events_at ON bill_events(at);
  `);
};
