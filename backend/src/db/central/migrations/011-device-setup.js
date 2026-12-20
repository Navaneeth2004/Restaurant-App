'use strict';
/** A device linked with a pairing code may create its own staff account (name + PIN) until this time. Empty = it may not. */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => addColumn(db, 'devices', 'setup_until', 'TEXT DEFAULT NULL');
