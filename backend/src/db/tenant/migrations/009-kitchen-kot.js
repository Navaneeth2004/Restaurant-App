'use strict';
/** Per kitchen: does it use printed tickets (KOT) at all, and which kinds of ticket are switched off for it (comma list). */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'kitchens', 'kot_enabled', 'INTEGER NOT NULL DEFAULT 1');
  addColumn(db, 'kitchens', 'kot_off', "TEXT NOT NULL DEFAULT ''");
};
