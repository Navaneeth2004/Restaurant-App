'use strict';
/** Remembers the answer to each order request id, so a retry (even hours later, even after a restart) is never applied twice. */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS request_log (
      request_id TEXT PRIMARY KEY,
      response TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_request_log_created ON request_log(created_at);
  `);
};
