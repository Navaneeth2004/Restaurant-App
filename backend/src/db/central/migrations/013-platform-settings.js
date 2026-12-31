'use strict';
/** Settings that belong to the whole platform, not to one restaurant (for now: the name restaurants see on notices). */
module.exports = (db) => db.exec(`
  CREATE TABLE IF NOT EXISTS platform_settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);
