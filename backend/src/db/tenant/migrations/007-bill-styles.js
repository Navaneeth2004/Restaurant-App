'use strict';
/** Bill styles belong to the restaurant that designed them: the designs, and the pictures they use (WebP bytes). */
module.exports = (db) => db.exec(`
  CREATE TABLE IF NOT EXISTS bill_styles (
    slug TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    spec_json TEXT NOT NULL,                       -- the look (see services/billstyles/spec.js)
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS bill_assets (
    id TEXT PRIMARY KEY,                           -- 24 hex characters
    data BLOB NOT NULL,
    created_at TEXT NOT NULL
  );
`);
