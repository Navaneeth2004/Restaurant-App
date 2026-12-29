'use strict';
/**
 * Inventory analytics for a LOCAL date range: one payload for the screen, plus the filtered ledger and one ingredient's
 * stock over time. Read only: nothing here changes stock, orders or the menu.
 */
const { round2 } = require('../../lib/money');
const { fail } = require('../../lib/http');
const { dateOrNull, limitParam } = require('../../lib/input');
const { addDaysStr, localToday } = require('../../lib/local-time');
const { fromBase } = require('../../lib/units');
const repo = require('../../repositories/inventory/ingredients.repo');
const stats = require('./analytics/ledger-stats');
const { sold } = require('./analytics/sold');
const attention = require('./analytics/attention');
const recipeStats = require('./analytics/recipe-stats');
const recipes = require('./recipes');
const usageRepo = require('../../repositories/inventory/usage.repo');

const MAX_DAYS = 400;

function range(from, to, offset) {
  const today = localToday(offset);
  const end = dateOrNull(to) || today;
  const start = dateOrNull(from) || addDaysStr(end, -29);
  if (start > end) fail(400, 'The start date is after the end date.');
  if ((Date.parse(end) - Date.parse(start)) / 86400000 > MAX_DAYS) fail(400, 'Choose a period of at most 13 months.');
  return { from: start, to: end };
}

const inRange = (m, r) => m.day >= r.from && m.day <= r.to;

function build({ from, to, offset }) {
  const r = range(from, to, offset);
  const all = repo.allMovements().map(m => stats.shape(m, offset));
  const mine = all.filter(m => inRange(m, r));
  const stockNow = repo.list();
  const view = stockNow.map(i => ({ id: i.id, name: i.name, unit: i.unit, stock: fromBase(i.stock, i.unit), low: i.stock <= i.low_level, empty: i.stock <= 0, cost: i.cost, value: round2(fromBase(i.stock, i.unit) * i.cost) }));

  const purchaseRows = mine.filter(m => m.reason === 'purchase');
  const purchases = stats.purchases(purchaseRows);
  const waste = stats.wastage(mine.filter(m => m.reason === 'wastage'), purchases.total_value);
  const changes = stats.priceChanges(all.filter(m => m.reason === 'purchase'), r.from, r.to);
  const takes = stats.stocktakes(all);
  const takesInRange = takes.counts.filter(c => c.day >= r.from && c.day <= r.to);
  const lastCount = {};
  for (const c of takes.counts) lastCount[c.ingredient_id] = c.at;
  const salesData = sold({ from: r.from, to: r.to, offset });

  // with recipes on, "used" is what the sales took (the recipes' expected use); without, it is what the stocktakes found missing
  const rec = recipes.enabled() ? recipeStats.build({ r, offset, takes: takesInRange, sales: salesData }) : { available: false };
  const periodDays = Math.max(1, (Date.parse(r.to) - Date.parse(r.from)) / 86400000 + 1);
  const usage = view.map(i => {
    const exp = rec.available ? (rec.expected[i.id] || { used: 0 }) : null;
    const perDay = exp ? (exp.used > 0 ? exp.used / periodDays : null) : (takes.rate[i.id] || null);
    const inPeriod = takesInRange.filter(c => c.ingredient_id === i.id);
    const used = exp ? exp.used : inPeriod.reduce((s, c) => s + c.used, 0);
    const daysLeft = perDay ? Math.round((i.stock / perDay) * 10) / 10 : null;
    return {
      id: i.id, name: i.name, unit: i.unit, stock: i.stock, used: Math.round(used * 1000) / 1000, used_value: round2(used * i.cost),
      per_day: perDay ? Math.round(perDay * 100) / 100 : null, days_left: daysLeft, last_counted: lastCount[i.id] || null,
      reorder: i.empty || i.low || (daysLeft !== null && daysLeft <= 3),
    };
  });

  const usedValue = round2(usage.reduce((s, u) => s + u.used_value, 0));
  return {
    period: r, currency: salesData.currency,
    summary: {
      ingredients: view.length, stock_value: round2(view.reduce((s, i) => s + i.value, 0)), purchases_value: purchases.total_value,
      wastage_value: waste.total_value, wastage_pct: waste.pct_of_purchases, used_value: usedValue,
      low_count: view.filter(i => i.low).length, out_count: view.filter(i => i.empty).length,
      sales: salesData.summary.sales, items_sold: salesData.summary.items_sold, bills: salesData.summary.bills,
    },
    attention: attention.build({ stock: view, changes, waste, stocktakeAt: lastCount, offset, currency: salesData.currency }),
    stock: view, purchases: { ...purchases, price_changes: changes }, wastage: waste,
    usage: usage.sort((a, b) => b.used_value - a.used_value), stocktakes: takesInRange.reverse(),
    sold: salesData,
    recipes: rec.available ? { ...rec, expected: undefined } : rec,
  };
}

/** The ledger, newest first, filtered by ingredient, reason and person; 100 rows a page. */
function ledger({ from, to, offset, ingredient_id: ingredientId, reason, by, page }) {
  const r = range(from, to, offset);
  const size = 100;
  let rows = repo.allMovements().map(m => stats.shape(m, offset)).filter(m => inRange(m, r));
  if (ingredientId) rows = rows.filter(m => m.ingredient_id === Number(ingredientId));
  if (reason) rows = rows.filter(m => m.reason === reason);
  if (by) rows = rows.filter(m => (m.by_name || 'Not recorded') === by);
  rows.reverse();
  const skip = (limitParam(page, 1, 10000) - 1) * size;
  return {
    total: rows.length, page_size: size,
    rows: rows.slice(skip, skip + size).map(m => ({
      id: m.id, at: m.created_at, day: m.day, ingredient_id: m.ingredient_id, name: m.name, unit: m.unit, reason: m.reason, quantity: m.quantity,
      price: m.price, value: m.value, supplier: m.supplier, note: m.note, by: m.by_name,
    })),
  };
}

/** One ingredient: its stock at the end of each day of the range, and what moved. */
function series(id, { from, to, offset }) {
  const ing = repo.byId(id);
  if (!ing) fail(404, 'Ingredient not found');
  const r = range(from, to, offset);
  const rows = repo.allMovements().filter(m => m.ingredient_id === id).map(m => stats.shape(m, offset));
  // the stock at the end of each day: the ledger's movements plus what sales took (summed per day, as there are many)
  const delta = {};
  for (const m of rows) delta[m.day] = (delta[m.day] || 0) + m.quantity;
  for (const s of usageRepo.dailyNet(id, offset)) delta[s.day] = (delta[s.day] || 0) + fromBase(s.qty, ing.unit);
  let level = 0;
  const byDay = {};
  for (const d of Object.keys(delta).sort()) { level += delta[d]; byDay[d] = Math.round(level * 1000) / 1000; }
  const days = [];
  let carry = 0;
  for (const d of Object.keys(byDay).sort()) if (d < r.from) carry = byDay[d];
  for (let d = r.from; d <= r.to; d = addDaysStr(d, 1)) { if (byDay[d] !== undefined) carry = byDay[d]; days.push({ date: d, stock: carry }); }
  const inside = rows.filter(m => inRange(m, r));
  return {
    id, name: ing.name, unit: ing.unit, days, low_level: fromBase(ing.low_level, ing.unit),
    purchased: Math.round(inside.filter(m => m.reason === 'purchase').reduce((s, m) => s + m.quantity, 0) * 1000) / 1000,
    wasted: Math.round(-inside.filter(m => m.reason === 'wastage').reduce((s, m) => s + m.quantity, 0) * 1000) / 1000,
    prices: rows.filter(m => m.reason === 'purchase' && m.priced).map(m => ({ at: m.created_at, price: m.price })),
  };
}

module.exports = { build, ledger, series };
