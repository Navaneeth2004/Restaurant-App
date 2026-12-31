'use strict';
/** Platform-wide settings (central database). */
const central = require('../../db/central');

const get = (key) => (central.prepare('SELECT value FROM platform_settings WHERE key = ?').get(key) || {}).value ?? null;
const set = (key, value) => central.prepare('INSERT INTO platform_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
const remove = (key) => central.prepare('DELETE FROM platform_settings WHERE key = ?').run(key);

module.exports = { get, set, remove };
