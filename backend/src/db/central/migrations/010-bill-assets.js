'use strict';
/** Pictures used by bill designs (banners, borders, stamps), already shrunk to WebP. The id is random and unguessable. */
module.exports = (db) => db.exec(`
  CREATE TABLE IF NOT EXISTS bill_assets (
    id TEXT PRIMARY KEY,          -- 24 hex characters
    data BLOB NOT NULL,           -- WebP bytes
    created_at TEXT NOT NULL
  );
`);