'use strict';
const db = require('../../db/tenant');

const insert = (id, data, now) => db.prepare('INSERT INTO bill_assets (id, data, created_at) VALUES (?,?,?)').run(id, data, now);
const get = (id) => db.prepare('SELECT data FROM bill_assets WHERE id = ?').get(id);
const exists = (id) => !!db.prepare('SELECT 1 FROM bill_assets WHERE id = ?').get(id);
const count = () => db.prepare('SELECT COUNT(*) AS c FROM bill_assets').get().c;
const deleteAll = () => db.prepare('DELETE FROM bill_assets').run();
/** Removes pictures no design uses any more. Pictures newer than `before` are kept (just uploaded, design not saved yet). */
const deleteUnused = (keepIds, before) => db.prepare(
  'DELETE FROM bill_assets WHERE created_at < ? AND id NOT IN (SELECT value FROM json_each(?))').run(before, JSON.stringify(keepIds)).changes;

module.exports = { insert, get, exists, count, deleteAll, deleteUnused };
