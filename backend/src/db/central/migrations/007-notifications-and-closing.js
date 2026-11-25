'use strict';
/** Notifications (announcements, who they are for, read marks, poll votes) and the date an account was closed. */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'restaurants', 'closed_at', 'TEXT');
  db.exec(`
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,                              -- update | message | poll
      title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
      options_json TEXT, poll_closed_at TEXT,          -- polls only
      popup INTEGER NOT NULL DEFAULT 0,                -- shown full-screen the first time an admin opens the app
      automatic INTEGER NOT NULL DEFAULT 0,            -- written by the system (welcome, plan, ticket ...)
      dedupe_key TEXT,                                 -- an automatic notice with the same key is created only once
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_announcements_dedupe ON announcements(dedupe_key) WHERE dedupe_key IS NOT NULL;
    CREATE TABLE IF NOT EXISTS announcement_targets (
      announcement_id INTEGER NOT NULL REFERENCES announcements(id),
      target TEXT NOT NULL,                            -- all | plan:<slug> | rest:<restaurantId>
      PRIMARY KEY (announcement_id, target)
    );
    CREATE INDEX IF NOT EXISTS idx_announcement_targets ON announcement_targets(target);
    CREATE TABLE IF NOT EXISTS announcement_reads (
      announcement_id INTEGER NOT NULL, restaurant_id TEXT NOT NULL, read_at TEXT NOT NULL,
      PRIMARY KEY (announcement_id, restaurant_id)
    );
    CREATE TABLE IF NOT EXISTS poll_votes (
      announcement_id INTEGER NOT NULL, restaurant_id TEXT NOT NULL, option_index INTEGER NOT NULL,
      voted_by TEXT, updated_at TEXT NOT NULL,
      PRIMARY KEY (announcement_id, restaurant_id)
    );
  `);
};
