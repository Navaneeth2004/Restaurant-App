'use strict';
/** The phones and browsers an admin allowed to be alerted when the app is closed (web push). One row per browser; removed when the browser says it is gone. */
module.exports = (db) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint   TEXT PRIMARY KEY,
      staff_id   INTEGER NOT NULL,
      p256dh     TEXT NOT NULL,
      auth       TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
};
