'use strict';
const db = require('../../db/tenant');

const STOCK = '(SELECT COALESCE(SUM(qty), 0) FROM stock_movements m WHERE m.ingredient_id = i.id)';

/** One dish's recipe: its lines with what each ingredient is (removed ingredients are left out). */
const linesFor = (menuItemId) => db.prepare(`
  SELECT r.ingredient_id, r.qty, i.name, i.unit, i.cost FROM recipe_lines r JOIN ingredients i ON i.id = r.ingredient_id
  WHERE r.menu_item_id = ? AND i.active = 1 ORDER BY i.name COLLATE NOCASE`).all(menuItemId);

/** Every line of every dish that still exists, for the list. */
const allLines = () => db.prepare(`
  SELECT r.menu_item_id, r.qty, i.id AS ingredient_id, i.name, i.unit, i.cost FROM recipe_lines r
  JOIN ingredients i ON i.id = r.ingredient_id AND i.active = 1 JOIN menu_items m ON m.id = r.menu_item_id`).all();

/** Replaces a dish's recipe with `lines` ({ ingredientId, qty }); an empty list removes it. */
const replace = (menuItemId, lines) => db.transaction(() => {
  db.prepare('DELETE FROM recipe_lines WHERE menu_item_id = ?').run(menuItemId);
  const ins = db.prepare('INSERT INTO recipe_lines (menu_item_id, ingredient_id, qty) VALUES (?,?,?)');
  for (const l of lines) ins.run(menuItemId, l.ingredientId, l.qty);
})();

/** Dishes (still on the menu) that need an ingredient which is at or below zero. */
const dishesOutOfStock = () => db.prepare(`
  SELECT DISTINCT r.menu_item_id AS id FROM recipe_lines r JOIN ingredients i ON i.id = r.ingredient_id AND i.active = 1
  JOIN menu_items m ON m.id = r.menu_item_id WHERE ${STOCK} <= 0`).all().map(r => r.id);

/** Dishes the app switched to Sold Out by itself. */
const autoOffDishes = () => db.prepare('SELECT id, stock_count FROM menu_items WHERE auto_off = 1').all();
const setAuto = (id, off) => db.prepare('UPDATE menu_items SET available = ?, auto_off = ? WHERE id = ?').run(off ? 0 : 1, off ? 1 : 0, id);
const markAuto = (id, off) => db.prepare('UPDATE menu_items SET auto_off = ? WHERE id = ?').run(off ? 1 : 0, id);
const isAvailable = (id) => { const r = db.prepare('SELECT available, auto_off FROM menu_items WHERE id = ?').get(id); return r ? r.available === 1 : false; };

const deleteForDish = (menuItemId) => db.prepare('DELETE FROM recipe_lines WHERE menu_item_id = ?').run(menuItemId);
const deleteAll = () => db.prepare('DELETE FROM recipe_lines').run();

module.exports = { linesFor, allLines, replace, dishesOutOfStock, autoOffDishes, setAuto, markAuto, isAvailable, deleteForDish, deleteAll };
