'use strict';
/** Optional portion count per menu item: stock_count (null = not counted) and stock_start (what "start of day" resets it to). */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'menu_items', 'stock_count', 'INTEGER DEFAULT NULL');
  addColumn(db, 'menu_items', 'stock_start', 'INTEGER DEFAULT NULL');
};
