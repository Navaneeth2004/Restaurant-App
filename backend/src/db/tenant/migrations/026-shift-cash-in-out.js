'use strict';
/**
 * A shift also counts the cash that came in from customer accounts (dues paid and advances taken) and the cash that went out as credit-note
 * refunds, each in the shift that was open when the money moved (not the shift of the original bill). A closed shift keeps what it worked out.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'shifts', 'khata_cash', 'REAL DEFAULT 0');
  addColumn(db, 'shifts', 'cash_refunds', 'REAL DEFAULT 0');
};
