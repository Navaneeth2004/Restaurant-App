'use strict';
/** Bill styles (root designs them, restaurants pick one) and who may use which: rules by subscription or restaurant. */
module.exports = (db) => db.exec(`
  CREATE TABLE IF NOT EXISTS bill_styles (
    slug TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    spec_json TEXT NOT NULL,                       -- the look (see services/billstyles/spec.js)
    price INTEGER NOT NULL DEFAULT 0,              -- 0 = free for everyone
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS bill_style_rules (
    style TEXT NOT NULL,                           -- a style slug, or '*' = every style
    target TEXT NOT NULL,                          -- plan:<slug> | rest:<restaurantId>
    mode TEXT NOT NULL,                            -- free | hidden
    PRIMARY KEY (style, target)
  );
`);
