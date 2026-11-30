'use strict';
/** A root session belongs to ONE browser tab: the hash of the tab's own id is kept next to it. */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => addColumn(db, 'root_sessions', 'tab_hash', 'TEXT');
