'use strict';
/**
 * Part 3 of the bill work:
 *  - discount / charges / complimentary on a bill (`orders.adjust_json` on the invoice row, `orders.bill_adjust` = the net change before tax),
 *  - portions (variants) and add-ons on the menu, copied onto the order line,
 *  - a tax rate (or "no GST") per menu item, copied onto the order line so a bill never changes later,
 *  - items sold by weight, and open-price items with a limit.
 * Older rows keep working: a line without a tax rate uses the rate stored with the bill.
 */
const { addColumn } = require('../../sqlite-utils');

module.exports = (db) => {
  addColumn(db, 'orders', 'bill_adjust', 'REAL DEFAULT 0');             // charges minus discount, before tax (reports add it to `total`)
  addColumn(db, 'orders', 'adjust_json', 'TEXT DEFAULT NULL');          // { discount, charges, comp } of the bill, on the row that carries the invoice number

  addColumn(db, 'menu_items', 'tax_percent', 'REAL DEFAULT NULL');      // NULL = the restaurant's rate
  addColumn(db, 'menu_items', 'tax_mode', "TEXT DEFAULT 'gst'");        // 'gst' | 'none' (no GST: liquor and similar)
  addColumn(db, 'menu_items', 'sold_by', "TEXT DEFAULT 'unit'");        // 'unit' | 'weight' (price is then per `unit`, the quantity may be decimal)
  addColumn(db, 'menu_items', 'unit', 'TEXT DEFAULT NULL');             // 'kg', 'g' ... shown next to the quantity of a weighed item
  addColumn(db, 'menu_items', 'open_max', 'REAL DEFAULT NULL');         // not NULL = the price is typed when ordering, up to this amount

  addColumn(db, 'order_items', 'variant_id', 'INTEGER DEFAULT NULL');
  addColumn(db, 'order_items', 'addons_json', 'TEXT DEFAULT NULL');     // [{ id, name, price }] chosen for this line (the line price already includes them)
  addColumn(db, 'order_items', 'tax_percent', 'REAL DEFAULT NULL');
  addColumn(db, 'order_items', 'tax_mode', "TEXT DEFAULT 'gst'");
  addColumn(db, 'order_items', 'unit', 'TEXT DEFAULT NULL');
  addColumn(db, 'order_items', 'portion_factor', 'REAL DEFAULT 1');     // how much of a portion / recipe one unit of this line uses (half = 0.5)

  db.exec(`
    CREATE TABLE IF NOT EXISTS menu_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      portion_factor REAL NOT NULL DEFAULT 1,
      available INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_menu_variants_item ON menu_variants(menu_item_id);
    CREATE TABLE IF NOT EXISTS addon_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      required INTEGER NOT NULL DEFAULT 0,
      multiple INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS addons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      available INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (group_id) REFERENCES addon_groups(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_addons_group ON addons(group_id);
    CREATE TABLE IF NOT EXISTS menu_item_addon_groups (
      menu_item_id INTEGER NOT NULL,
      group_id INTEGER NOT NULL,
      PRIMARY KEY (menu_item_id, group_id),
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
      FOREIGN KEY (group_id) REFERENCES addon_groups(id) ON DELETE CASCADE
    );
  `);
};
