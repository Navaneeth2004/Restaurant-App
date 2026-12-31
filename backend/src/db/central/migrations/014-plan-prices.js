'use strict';
/** A plan's monthly price, typed by root. Empty = "Contact us"; 0 = free (the trial). */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'subscriptions', 'price_monthly', 'REAL');
  db.prepare("UPDATE subscriptions SET price_monthly = 0 WHERE slug = 'trial' AND price_monthly IS NULL").run();
};
