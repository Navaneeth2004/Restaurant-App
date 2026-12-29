'use strict';
/**
 * The recipe side of the analytics: what sales took from stock (the expected use), what it cost against what the dishes earned, and
 * where a stocktake found something different. Only used when recipes are switched on. Read only.
 */
const { round2 } = require('../../../lib/money');
const { fromBase } = require('../../../lib/units');
const usage = require('../../../repositories/inventory/usage.repo');
const menu = require('../../../repositories/catalog/menu.repo');
const recipes = require('../recipes');

const MISSING = 8;
const bump = (map, key, init) => map[key] || (map[key] = init);
const r3 = (n) => Math.round(n * 1000) / 1000;

/** @param r { from, to }  @param takes the stocktakes inside the range  @param sales the "sold" part of the analytics */
function build({ r, offset, takes, sales }) {
  const rows = usage.byDay({ from: r.from, to: r.to, offsetMin: offset });
  const names = Object.fromEntries(menu.list().map(m => [m.id, m.name]));
  const soldBy = new Map(sales.items.map(i => [i.name.toLowerCase(), i]));
  const byIng = {}, byDish = {}, daily = {};

  for (const u of rows) {
    const qty = fromBase(-u.qty, u.unit);
    const value = fromBase(-u.costQty, u.unit);
    const i = bump(byIng, u.ingredient_id, { id: u.ingredient_id, name: u.ingredient, unit: u.unit, expected_used: 0, used_value: 0, counted_gap: 0, gap_value: 0 });
    i.expected_used += qty; i.used_value += value;
    bump(daily, u.day, { date: u.day, cost: 0 }).cost += value;
    if (u.menu_item_id) bump(byDish, u.menu_item_id, { id: u.menu_item_id, name: names[u.menu_item_id] || 'Removed dish', cost: 0 }).cost += value;
  }
  // what the stocktakes found different from what the recipes expected (negative = less on the shelf than expected)
  for (const c of takes) {
    const i = bump(byIng, c.ingredient_id, { id: c.ingredient_id, name: c.name, unit: c.unit, expected_used: 0, used_value: 0, counted_gap: 0, gap_value: 0 });
    i.counted_gap += c.diff; i.gap_value += c.value * Math.sign(c.diff);
  }

  const dishes = Object.values(byDish).map(d => {
    const s = soldBy.get(d.name.toLowerCase());
    const revenue = s ? s.revenue : 0;
    return { id: d.id, name: d.name, sold: s ? s.qty_sold : 0, revenue: round2(revenue), cost: round2(d.cost), cost_pct: revenue > 0 ? Math.round((d.cost / revenue) * 1000) / 10 : null };
  }).sort((a, b) => b.cost - a.cost);

  const cost = round2(dishes.reduce((s, d) => s + d.cost, 0));
  const earned = dishes.reduce((s, d) => s + d.revenue, 0);
  const list = recipes.list(offset);
  const fix = (o) => ({ ...o, expected_used: r3(o.expected_used), used_value: round2(o.used_value), counted_gap: r3(o.counted_gap), gap_value: round2(o.gap_value) });
  const ingredients = Object.values(byIng).map(fix).sort((a, b) => b.used_value - a.used_value);

  return {
    available: true,
    summary: {
      cost, sales: round2(earned), food_cost_pct: earned > 0 ? Math.round((cost / earned) * 1000) / 10 : null,
      gap_value: round2(ingredients.reduce((s, i) => s + i.gap_value, 0)), costed_dishes: dishes.length,
    },
    coverage: list.coverage,
    by_dish: dishes, by_ingredient: ingredients,
    daily: Object.values(daily).map(d => ({ ...d, cost: round2(d.cost) })).sort((a, b) => a.date.localeCompare(b.date)),
    missing: list.dishes.filter(d => !d.has_recipe && d.sold > 0).slice(0, MISSING).map(d => ({ id: d.id, name: d.name, sold: d.sold, revenue: d.revenue })),
    expected: Object.fromEntries(ingredients.map(i => [i.id, { used: i.expected_used, value: i.used_value }])),
  };
}

module.exports = { build };
