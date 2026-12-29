'use strict';
const db = require('../../db/tenant');

const mod = (offsetMin) => `${offsetMin >= 0 ? '+' : '-'}${Math.abs(offsetMin)} minutes`;

/**
 * What sales took from stock, net of cancels, per local day, ingredient and dish. `qty` is in base units (negative = taken);
 * `costQty` is qty x the price per unit saved with each movement (divide by the unit's size for money).
 */
function byDay({ from, to, offsetMin, ingredientId = null }) {
  return db.prepare(`
    SELECT strftime('%Y-%m-%d', m.created_at, @mod) AS day, m.ingredient_id, m.menu_item_id, i.name AS ingredient, i.unit,
           SUM(m.qty) AS qty, SUM(m.qty * COALESCE(m.unit_cost, i.cost)) AS costQty
    FROM stock_movements m JOIN ingredients i ON i.id = m.ingredient_id
    WHERE m.reason IN ('sale', 'sale_return') AND (@ing IS NULL OR m.ingredient_id = @ing)
      AND strftime('%Y-%m-%d', m.created_at, @mod) BETWEEN @from AND @to
    GROUP BY day, m.ingredient_id, m.menu_item_id`).all({ mod: mod(offsetMin), ing: ingredientId, from, to });
}

/** The same per ingredient and local day over the whole history, for one ingredient's stock graph. */
const dailyNet = (ingredientId, offsetMin) => db.prepare(`
  SELECT strftime('%Y-%m-%d', created_at, @mod) AS day, SUM(qty) AS qty FROM stock_movements
  WHERE ingredient_id = @ing AND reason IN ('sale', 'sale_return') GROUP BY day`).all({ mod: mod(offsetMin), ing: ingredientId });

module.exports = { byDay, dailyNet };
