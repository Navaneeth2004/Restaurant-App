'use strict';
/** Portions (variants) of a menu item, and add-on groups with their choices. */
const db = require('../../db/tenant');

const variantsOf = (itemId) => db.prepare('SELECT * FROM menu_variants WHERE menu_item_id = ? ORDER BY sort_order, id').all(itemId);
const allVariants = () => db.prepare('SELECT * FROM menu_variants ORDER BY menu_item_id, sort_order, id').all();
const variantById = (id) => db.prepare('SELECT * FROM menu_variants WHERE id = ?').get(id);
const insertVariant = (itemId, v, sort) => db.prepare(
  'INSERT INTO menu_variants (menu_item_id, name, price, portion_factor, available, sort_order) VALUES (?,?,?,?,?,?)')
  .run(itemId, v.name, v.price, v.portion_factor, v.available, sort).lastInsertRowid;
const updateVariant = (id, v, sort) => db.prepare(
  'UPDATE menu_variants SET name = ?, price = ?, portion_factor = ?, available = ?, sort_order = ? WHERE id = ?')
  .run(v.name, v.price, v.portion_factor, v.available, sort, id);
const deleteVariants = (itemId, keepIds) => db.prepare(
  'DELETE FROM menu_variants WHERE menu_item_id = ? AND id NOT IN (SELECT value FROM json_each(?))').run(itemId, JSON.stringify(keepIds));

const groups = () => db.prepare('SELECT * FROM addon_groups ORDER BY sort_order, id').all();
const groupById = (id) => db.prepare('SELECT * FROM addon_groups WHERE id = ?').get(id);
const allAddons = () => db.prepare('SELECT * FROM addons ORDER BY group_id, sort_order, id').all();
const addonsOf = (groupId) => db.prepare('SELECT * FROM addons WHERE group_id = ? ORDER BY sort_order, id').all(groupId);
const addonById = (id) => db.prepare('SELECT * FROM addons WHERE id = ?').get(id);
const insertGroup = (g, sort) => db.prepare('INSERT INTO addon_groups (name, required, multiple, sort_order) VALUES (?,?,?,?)')
  .run(g.name, g.required, g.multiple, sort).lastInsertRowid;
const updateGroup = (id, g) => db.prepare('UPDATE addon_groups SET name = ?, required = ?, multiple = ? WHERE id = ?').run(g.name, g.required, g.multiple, id);
const deleteGroup = (id) => db.prepare('DELETE FROM addon_groups WHERE id = ?').run(id);
const insertAddon = (groupId, a, sort) => db.prepare('INSERT INTO addons (group_id, name, price, available, sort_order) VALUES (?,?,?,?,?)')
  .run(groupId, a.name, a.price, a.available, sort).lastInsertRowid;
const updateAddon = (id, a, sort) => db.prepare('UPDATE addons SET name = ?, price = ?, available = ?, sort_order = ? WHERE id = ?')
  .run(a.name, a.price, a.available, sort, id);
const deleteAddons = (groupId, keepIds) => db.prepare(
  'DELETE FROM addons WHERE group_id = ? AND id NOT IN (SELECT value FROM json_each(?))').run(groupId, JSON.stringify(keepIds));

const links = () => db.prepare('SELECT menu_item_id, group_id FROM menu_item_addon_groups').all();
const groupIdsOf = (itemId) => db.prepare('SELECT group_id FROM menu_item_addon_groups WHERE menu_item_id = ? ORDER BY group_id').all(itemId).map(r => r.group_id);
const clearLinks = (itemId) => db.prepare('DELETE FROM menu_item_addon_groups WHERE menu_item_id = ?').run(itemId);
const link = (itemId, groupId) => db.prepare('INSERT OR IGNORE INTO menu_item_addon_groups (menu_item_id, group_id) VALUES (?, ?)').run(itemId, groupId);

module.exports = {
  variantsOf, allVariants, variantById, insertVariant, updateVariant, deleteVariants,
  groups, groupById, allAddons, addonsOf, addonById, insertGroup, updateGroup, deleteGroup, insertAddon, updateAddon, deleteAddons,
  links, groupIdsOf, clearLinks, link,
};
