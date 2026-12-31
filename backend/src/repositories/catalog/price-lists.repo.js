'use strict';
const db = require('../../db/tenant');

const all = () => db.prepare('SELECT * FROM price_lists ORDER BY id').all();
const byId = (id) => db.prepare('SELECT * FROM price_lists WHERE id = ?').get(id);
const insert = (name, now) => db.prepare('INSERT INTO price_lists (name, created_at) VALUES (?, ?)').run(name, now).lastInsertRowid;
const rename = (id, name) => db.prepare('UPDATE price_lists SET name = ? WHERE id = ?').run(name, id);
const remove = (id) => {
  db.prepare('DELETE FROM price_list_prices WHERE list_id = ?').run(id);
  db.prepare('DELETE FROM price_list_addon_prices WHERE list_id = ?').run(id);
  db.prepare('UPDATE tables SET price_list_id = NULL WHERE price_list_id = ?').run(id);
  db.prepare("DELETE FROM settings WHERE key = 'parcel_price_list' AND value = ?").run(String(id));
  db.prepare('DELETE FROM price_lists WHERE id = ?').run(id);
};

const pricesOf = (listId) => db.prepare('SELECT menu_item_id, variant_id, price FROM price_list_prices WHERE list_id = ?').all(listId);
const priceOf = (listId, itemId, variantId) =>
  (db.prepare('SELECT price FROM price_list_prices WHERE list_id = ? AND menu_item_id = ? AND variant_id = ?').get(listId, itemId, variantId) || {}).price ?? null;
const setPrice = (listId, itemId, variantId, price) =>
  db.prepare('INSERT INTO price_list_prices (list_id, menu_item_id, variant_id, price) VALUES (?, ?, ?, ?) ON CONFLICT(list_id, menu_item_id, variant_id) DO UPDATE SET price = excluded.price')
    .run(listId, itemId, variantId, price);
const clearPrice = (listId, itemId, variantId) =>
  db.prepare('DELETE FROM price_list_prices WHERE list_id = ? AND menu_item_id = ? AND variant_id = ?').run(listId, itemId, variantId);
const addonPricesOf = (listId) => db.prepare('SELECT addon_id, price FROM price_list_addon_prices WHERE list_id = ?').all(listId);
const addonPriceOf = (listId, addonId) =>
  (db.prepare('SELECT price FROM price_list_addon_prices WHERE list_id = ? AND addon_id = ?').get(listId, addonId) || {}).price ?? null;
const setAddonPrice = (listId, addonId, price) =>
  db.prepare('INSERT INTO price_list_addon_prices (list_id, addon_id, price) VALUES (?, ?, ?) ON CONFLICT(list_id, addon_id) DO UPDATE SET price = excluded.price').run(listId, addonId, price);
const clearAddonPrice = (listId, addonId) => db.prepare('DELETE FROM price_list_addon_prices WHERE list_id = ? AND addon_id = ?').run(listId, addonId);
const assignTable = (tableId, listId) => db.prepare('UPDATE tables SET price_list_id = ? WHERE id = ?').run(listId, tableId);
const tableList = (tableId) => (db.prepare('SELECT price_list_id FROM tables WHERE id = ?').get(tableId) || {}).price_list_id ?? null;

module.exports = {
  all, byId, insert, rename, remove, pricesOf, priceOf, setPrice, clearPrice, addonPricesOf, addonPriceOf, setAddonPrice, clearAddonPrice, assignTable, tableList,
};
