'use strict';
/** Email login: owners and root accounts get an email (unique), a verification time, and one-time codes are kept hashed. */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'owners', 'email', 'TEXT');                       // lowercase; login name
  addColumn(db, 'owners', 'email_verified_at', 'TEXT');           // null = not verified yet
  addColumn(db, 'root_audit', 'owner_email', 'TEXT');
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_owners_email ON owners(email) WHERE email IS NOT NULL;
    CREATE TABLE IF NOT EXISTS email_codes (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL,      -- signup | reset | root_login
      code_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL, expires_at TEXT NOT NULL, consumed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_email_codes ON email_codes(email, purpose, created_at);
  `);
};
