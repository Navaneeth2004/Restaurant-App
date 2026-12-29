'use strict';
const db = require('../../db/tenant');

const WITH_STOCK = `
  SELECT i.*, COALESCE((SELECT SUM(qty) FROM stock_movements m WHERE m.ingredient_id = i.id), 0) AS stock
  FROM ingredients i`;

const list = () => db.prepare(`${WITH_STOCK} WHERE i.active = 1 ORDER BY i.name COLLATE NOCASE`).all();
const byId = (id) => db.prepare(`${WITH_STOCK} WHERE i.id = ? AND i.active = 1`).get(id);
const count = () => db.prepare('SELECT COUNT(*) AS n FROM ingredients WHERE active = 1').get().n;
const nameTaken = (name, exceptId = 0) =>
  !!db.prepare('SELECT id FROM ingredients WHERE active = 1 AND LOWER(name) = LOWER(?) AND id != ?').get(name, exceptId);
const insert = ({ name, unit, lowLevel, cost }) =>
  db.prepare('INSERT INTO ingredients (name, unit, low_level, cost) VALUES (?,?,?,?)').run(name, unit, lowLevel, cost).lastInsertRowid;
const update = (id, { name, unit, lowLevel, cost }) =>
  db.prepare('UPDATE ingredients SET name = ?, unit = ?, low_level = ?, cost = ? WHERE id = ?').run(name, unit, lowLevel, cost, id);
const setCost = (id, cost) => db.prepare('UPDATE ingredients SET cost = ? WHERE id = ?').run(cost, id);
const archive = (id) => db.prepare('UPDATE ingredients SET active = 0 WHERE id = ?').run(id);

const addMovement = ({ ingredientId, qty, reason, unitCost = null, supplier = '', note = '', by = '', at, orderItemId = null, menuItemId = null }) =>
  db.prepare('INSERT INTO stock_movements (ingredient_id, qty, reason, unit_cost, supplier, note, by_name, created_at, order_item_id, menu_item_id) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(ingredientId, qty, reason, unitCost, supplier, note, by, at, orderItemId, menuItemId).lastInsertRowid;
const history = (id, limit) =>
  db.prepare("SELECT * FROM stock_movements WHERE ingredient_id = ? AND reason NOT IN ('sale', 'sale_return') ORDER BY id DESC LIMIT ?").all(id, limit);
/**
 * Every movement of every ingredient (also removed ones) EXCEPT the ones sales made (those are many; see sales-usage), oldest first,
 * with what the ingredient is. A stocktake also carries `bal`: the stock right after it (sales included).
 */
const allMovements = () => db.prepare(`
  SELECT m.*, i.name, i.unit, i.cost, i.active,
    CASE WHEN m.reason = 'stocktake' THEN (SELECT SUM(x.qty) FROM stock_movements x WHERE x.ingredient_id = m.ingredient_id AND x.id <= m.id) END AS bal
  FROM stock_movements m JOIN ingredients i ON i.id = m.ingredient_id WHERE m.reason NOT IN ('sale', 'sale_return') ORDER BY m.id`).all();
const deleteAll = () => { db.prepare('DELETE FROM stock_movements').run(); db.prepare('DELETE FROM ingredients').run(); };

/** What an order line still holds from stock: per ingredient the net amount taken (negative) and what it cost then. */
const heldByOrderItem = (orderItemId) => db.prepare(`
  SELECT ingredient_id, SUM(qty) AS qty, MAX(unit_cost) AS unit_cost, MAX(menu_item_id) AS menu_item_id FROM stock_movements
  WHERE order_item_id = ? AND reason IN ('sale', 'sale_return') GROUP BY ingredient_id HAVING SUM(qty) != 0`).all(orderItemId);
/** Stock of the ingredients with these ids (id -> stock in base units). */
const stockOf = (ids) => Object.fromEntries(db.prepare(`${WITH_STOCK} WHERE i.id IN (SELECT value FROM json_each(?))`).all(JSON.stringify(ids)).map(r => [r.id, r.stock]));

module.exports = { heldByOrderItem, stockOf, list, byId, count, nameTaken, insert, update, setCost, archive, addMovement, history, allMovements, deleteAll };
