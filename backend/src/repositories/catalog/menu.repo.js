'use strict';
const db = require('../../db/tenant');

const WITH_CATEGORY = `
  SELECT m.*, c.name AS category_name
  FROM menu_items m JOIN categories c ON m.category_id = c.id`;

const list = () => db.prepare(`${WITH_CATEGORY} ORDER BY c.sort_order, m.sort_order, m.id`).all();
const listAvailable = () => db.prepare(`${WITH_CATEGORY} WHERE m.available = 1 ORDER BY c.sort_order, m.sort_order, m.id`).all();
const byCategory = (catId) => db.prepare(`${WITH_CATEGORY} WHERE m.category_id = ? ORDER BY m.sort_order, m.id`).all(catId);
const withCategory = (id) => db.prepare(`${WITH_CATEGORY} WHERE m.id = ?`).get(id);
const rawById = (id) => db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
/** Is this short code already on another item? */
const codeTaken = (code, exceptId = 0) => !!db.prepare('SELECT 1 FROM menu_items WHERE short_code = ? AND id != ?').get(code, exceptId);
const maxSort = (catId) => db.prepare('SELECT MAX(sort_order) AS m FROM menu_items WHERE category_id = ?').get(catId).m || 0;
const existsByName = (name, catId) =>
  !!db.prepare('SELECT id FROM menu_items WHERE LOWER(name) = LOWER(?) AND category_id = ?').get(name, catId);

const PLAIN_SALE = { tax_percent: null, tax_mode: 'gst', sold_by: 'unit', unit: null, open_max: null, open_min: null, short_code: null };
const insert = ({ name, description, price, categoryId, imagePath, sortOrder, available = 1, kitchenId = null, sale = PLAIN_SALE }) =>
  db.prepare(`INSERT INTO menu_items (name, description, price, category_id, image_path, available, sort_order, kitchen_id,
    tax_percent, tax_mode, sold_by, unit, open_max, open_min, short_code) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(name, description, price, categoryId, imagePath, available, sortOrder, kitchenId,
      sale.tax_percent, sale.tax_mode, sale.sold_by, sale.unit, sale.open_max, sale.open_min, sale.short_code).lastInsertRowid;

const update = (id, f) => db.prepare(`
  UPDATE menu_items SET
    name = COALESCE(?, name), description = COALESCE(?, description), price = COALESCE(?, price),
    category_id = COALESCE(?, category_id), image_path = ?, available = COALESCE(?, available), kitchen_id = ?,
    stock_count = ?, stock_start = ?,
    tax_percent = ?, tax_mode = ?, sold_by = ?, unit = ?, open_max = ?, open_min = ?, short_code = ?
  WHERE id = ?`).run(f.name, f.description, f.price, f.categoryId, f.imagePath, f.available, f.kitchenId, f.stockCount, f.stockStart,
    f.sale.tax_percent, f.sale.tax_mode, f.sale.sold_by, f.sale.unit, f.sale.open_max, f.sale.open_min, f.sale.short_code, id);

const reorder = (rows) => {
  const stmt = db.prepare('UPDATE menu_items SET sort_order = ? WHERE id = ?');
  db.transaction(() => { for (const { id, sort_order } of rows) stmt.run(sort_order, id); })();
};
const setDaily = (id, flag) => db.prepare('UPDATE menu_items SET daily_price = ? WHERE id = ?').run(flag ? 1 : 0, id);
const setDailyPrice = (id, price, at) => db.prepare('UPDATE menu_items SET price = ?, price_set_at = ? WHERE id = ?').run(price, at, id);
const remove = (id) => db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
const inOpenOrder = (id) => !!db.prepare(`
  SELECT oi.id FROM order_items oi JOIN orders o ON oi.order_id = o.id
  WHERE oi.menu_item_id = ? AND o.status IN ('active', 'delivered') LIMIT 1`).get(id);
const imagePaths = () => db.prepare("SELECT id, image_path FROM menu_items WHERE image_path IS NOT NULL AND image_path != ''").all();
const setImage = (id, path) => db.prepare('UPDATE menu_items SET image_path = ? WHERE id = ?').run(path, id);
/** Moves a counted item's stock by `delta`; it becomes Sold Out at 0 or less and available again once above 0. Uncounted items are untouched. */
const adjustCount = (id, delta) => db.prepare(`
  UPDATE menu_items SET stock_count = stock_count + @d,
    available = CASE WHEN stock_count + @d <= 0 THEN 0 WHEN stock_count <= 0 THEN 1 ELSE available END
  WHERE id = @id AND stock_count IS NOT NULL`).run({ id, d: delta }).changes;
/** Start of day: every item that has a start amount goes back to it. */
const resetCounts = () => db.prepare(`
  UPDATE menu_items SET stock_count = stock_start, available = CASE WHEN stock_start > 0 THEN 1 ELSE 0 END
  WHERE stock_start IS NOT NULL`).run().changes;
const setCounts = (id, count, start) => db.prepare('UPDATE menu_items SET stock_count = ?, stock_start = ?, available = CASE WHEN ? IS NOT NULL AND ? <= 0 THEN 0 ELSE available END WHERE id = ?').run(count, start, count, count, id);
const withStart = () => db.prepare('SELECT id, stock_start FROM menu_items WHERE stock_start IS NOT NULL').all();
const deleteAll = () => db.prepare('DELETE FROM menu_items').run();

module.exports = {
  setDaily, setDailyPrice, list, listAvailable, byCategory, withCategory, rawById, codeTaken, maxSort, existsByName, insert, update, reorder,
  remove, inOpenOrder, imagePaths, setImage, deleteAll, adjustCount, resetCounts, withStart, setCounts,
};
