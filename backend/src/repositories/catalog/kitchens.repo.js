'use strict';
const db = require('../../db/tenant');

const list = () => db.prepare('SELECT id, name, is_main FROM kitchens ORDER BY id').all();
const byId = (id) => db.prepare('SELECT id, name, is_main FROM kitchens WHERE id = ?').get(id);
const byName = (name) => db.prepare('SELECT id FROM kitchens WHERE LOWER(name) = LOWER(?)').get(name);
const count = () => db.prepare('SELECT COUNT(*) AS c FROM kitchens').get().c;
const insert = (name, isMain) => db.prepare('INSERT INTO kitchens (name, is_main) VALUES (?, ?)').run(name, isMain ? 1 : 0).lastInsertRowid;
const rename = (id, name) => db.prepare('UPDATE kitchens SET name = ? WHERE id = ?').run(name, id);
const setMain = (id) => db.prepare('UPDATE kitchens SET is_main = CASE WHEN id = ? THEN 1 ELSE 0 END').run(id);
const remove = (id) => db.prepare('DELETE FROM kitchens WHERE id = ?').run(id);

/** Items that pointed at a removed kitchen fall back to the main kitchen (kitchen_id NULL). */
function unassign(id) {
  db.prepare('UPDATE menu_items SET kitchen_id = NULL WHERE kitchen_id = ?').run(id);
  db.prepare('UPDATE order_items SET kitchen_id = NULL WHERE kitchen_id = ?').run(id);
}

module.exports = { list, byId, byName, count, insert, rename, setMain, remove, unassign };
