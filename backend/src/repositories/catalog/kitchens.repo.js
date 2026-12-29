'use strict';
const db = require('../../db/tenant');

const COLUMNS = 'id, name, is_main, kot_enabled, kot_off';
const list = () => db.prepare(`SELECT ${COLUMNS} FROM kitchens ORDER BY id`).all();
const byId = (id) => db.prepare(`SELECT ${COLUMNS} FROM kitchens WHERE id = ?`).get(id);
const byName = (name) => db.prepare('SELECT id FROM kitchens WHERE LOWER(name) = LOWER(?)').get(name);
const count = () => db.prepare('SELECT COUNT(*) AS c FROM kitchens').get().c;
const insert = (name, isMain) => db.prepare('INSERT INTO kitchens (name, is_main) VALUES (?, ?)').run(name, isMain ? 1 : 0).lastInsertRowid;
const rename = (id, name) => db.prepare('UPDATE kitchens SET name = ? WHERE id = ?').run(name, id);
const setMain = (id) => db.prepare('UPDATE kitchens SET is_main = CASE WHEN id = ? THEN 1 ELSE 0 END').run(id);
const setKot = (id, enabled) => db.prepare('UPDATE kitchens SET kot_enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
const setKotOff = (id, csv) => db.prepare('UPDATE kitchens SET kot_off = ? WHERE id = ?').run(csv, id);
const remove = (id) => db.prepare('DELETE FROM kitchens WHERE id = ?').run(id);

/** Items that pointed at a removed kitchen fall back to the main kitchen (kitchen_id NULL). */
function unassign(id) {
  db.prepare('UPDATE menu_items SET kitchen_id = NULL WHERE kitchen_id = ?').run(id);
  db.prepare('UPDATE order_items SET kitchen_id = NULL WHERE kitchen_id = ?').run(id);
}

module.exports = { list, byId, byName, count, insert, rename, setMain, setKot, setKotOff, remove, unassign };
