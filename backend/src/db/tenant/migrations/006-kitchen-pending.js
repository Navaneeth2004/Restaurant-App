'use strict';
/** kitchen_pending = 1 keeps a PAID parcel on the kitchen screen until the kitchen hands it over. */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'orders', 'kitchen_pending', 'INTEGER NOT NULL DEFAULT 0');
};
