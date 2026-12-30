'use strict';
/**
 * A fourth staff role, "supervisor" (works the floor like a waiter and can approve cancels, discounts ...), and who took and who closed each order
 * (names are stored as text, like the bill log, so they stay readable after a person is removed).
 * SQLite cannot change a CHECK, so the staff table is rebuilt (nothing references it).
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'staff'").get();
  if (sql && !/supervisor/.test(sql.sql)) {
    db.exec(`
      CREATE TABLE staff_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        pin TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin','supervisor','waiter','kitchen')),
        active INTEGER DEFAULT 1
      );
      INSERT INTO staff_new (id, name, pin, role, active) SELECT id, name, pin, role, active FROM staff;
      DROP TABLE staff;
      ALTER TABLE staff_new RENAME TO staff;
    `);
  }
  addColumn(db, 'orders', 'created_by', 'TEXT DEFAULT NULL');   // who took the order ("QR customer" for a customer's own)
  addColumn(db, 'orders', 'closed_by', 'TEXT DEFAULT NULL');    // who took the payment and closed the bill
};
