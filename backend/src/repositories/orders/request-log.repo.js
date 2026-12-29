'use strict';
const db = require('../../db/tenant');

const get = (id) => (db.prepare('SELECT response FROM request_log WHERE request_id = ?').get(id) || {}).response || null;
const put = (id, response, at) => db.prepare('INSERT OR IGNORE INTO request_log (request_id, response, created_at) VALUES (?, ?, ?)').run(id, response, at);
const purgeBefore = (iso) => db.prepare('DELETE FROM request_log WHERE created_at < ?').run(iso);

module.exports = { get, put, purgeBefore };
