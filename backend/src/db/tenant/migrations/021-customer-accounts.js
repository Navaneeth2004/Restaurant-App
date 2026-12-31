'use strict';
/**
 * Customer accounts (khata) and advances. One ledger per customer: what a bill put on account is a positive amount (the customer owes it),
 * money received is negative. The balance is the sum: positive = owes, negative = an advance the restaurant holds for them.
 */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, phone TEXT, credit_limit REAL, note TEXT,
      active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone) WHERE phone IS NOT NULL;
    CREATE TABLE IF NOT EXISTS customer_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      at TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('sale', 'received')),
      amount REAL NOT NULL, order_id TEXT, invoice_no INTEGER, method TEXT, note TEXT, by_name TEXT, approved_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_ledger_customer ON customer_ledger(customer_id);
  `);
};
