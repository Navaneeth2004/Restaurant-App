'use strict';
/**
 * Kitchen order tickets (KOT). Every ticket is a row: what to print (payload, a snapshot, so a later change never alters a ticket
 * that was already made), which kitchen's printer it is for, and where it is: pending -> claimed (a screen is printing it) -> printed / failed.
 */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS print_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      kitchen_id INTEGER DEFAULT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      duplicate INTEGER NOT NULL DEFAULT 0,
      error TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      claimed_at TEXT DEFAULT NULL,
      printed_at TEXT DEFAULT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_print_jobs_status ON print_jobs(kitchen_id, status);
  `);
};
