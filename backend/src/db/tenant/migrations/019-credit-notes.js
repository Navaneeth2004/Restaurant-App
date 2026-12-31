'use strict';
/**
 * Credit notes: the official paper that reduces a bill after it was issued (a refund). Their own number series (CN-000001, never reused),
 * each pointing at the invoice it corrects. The figures are the credit worked out at the time, so a note reads the same for ever.
 */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS credit_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_no INTEGER NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      visit_key TEXT NOT NULL, order_id TEXT NOT NULL, table_id TEXT, table_label TEXT,
      invoice_no INTEGER NOT NULL, invoice_at TEXT,
      customer_name TEXT, customer_gstin TEXT,
      reason TEXT NOT NULL, refund_method TEXT NOT NULL,
      by_name TEXT, approved_by TEXT,
      lines_json TEXT NOT NULL, slabs_json TEXT NOT NULL,
      subtotal REAL NOT NULL, discount REAL NOT NULL, charges REAL NOT NULL,
      taxable REAL NOT NULL, non_gst REAL NOT NULL, cgst REAL NOT NULL, sgst REAL NOT NULL, tax REAL NOT NULL, total REAL NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_credit_notes_visit ON credit_notes(visit_key);
    CREATE INDEX IF NOT EXISTS idx_credit_notes_at ON credit_notes(created_at);
  `);
};
