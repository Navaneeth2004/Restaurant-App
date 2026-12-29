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

const addMovement = ({ ingredientId, qty, reason, unitCost = null, supplier = '', note = '', by = '', at }) =>
  db.prepare('INSERT INTO stock_movements (ingredient_id, qty, reason, unit_cost, supplier, note, by_name, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(ingredientId, qty, reason, unitCost, supplier, note, by, at).lastInsertRowid;
const history = (id, limit) =>
  db.prepare('SELECT * FROM stock_movements WHERE ingredient_id = ? ORDER BY id DESC LIMIT ?').all(id, limit);
/** Every movement of every ingredient (also removed ones), oldest first, with what the ingredient is. */
const allMovements = () => db.prepare(`
  SELECT m.*, i.name, i.unit, i.cost, i.active FROM stock_movements m JOIN ingredients i ON i.id = m.ingredient_id ORDER BY m.id`).all();
const deleteAll = () => { db.prepare('DELETE FROM stock_movements').run(); db.prepare('DELETE FROM ingredients').run(); };

module.exports = { list, byId, count, nameTaken, insert, update, setCost, archive, addMovement, history, allMovements, deleteAll };
