'use strict';
/**
 * Recipes (optional, admin only): what one portion of a dish takes from stock. Three things must all be on before a recipe does
 * anything: the plan (feature inventory.recipes, which needs the Inventory screen), the owner's own switch, and a recipe on the dish.
 * A dish without a recipe is never touched. Nothing here ever stops an order.
 */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { round2 } = require('../../lib/money');
const { addDaysStr, localToday } = require('../../lib/local-time');
const { MAX_BASE, fromBase, toBase } = require('../../lib/units');
const menu = require('../../repositories/catalog/menu.repo');
const ingredients = require('../../repositories/inventory/ingredients.repo');
const repo = require('../../repositories/inventory/recipes.repo');
const settings = require('../../repositories/catalog/settings.repo');
const revenue = require('../billing/revenue-data');
const { blockedBy } = require('../features/resolve');

const MAX_LINES = 30;
const TOP = 10;
const SALES_DAYS = 30;

/** The plan allows recipes (and the Inventory screen they live in). */
function allowed() {
  const { restaurant } = ctx.get();
  return Boolean(restaurant) && !blockedBy(restaurant, ['inventory.stock']) && !blockedBy(restaurant, ['inventory.recipes']);
}
/** Recipes are in use: allowed by the plan AND switched on by the owner. */
const enabled = () => allowed() && settings.get('recipes_enabled') === 'true';
const autoSoldOut = () => settings.get('recipes_auto_soldout') === 'true';

const lineView = (l) => {
  const quantity = fromBase(l.qty, l.unit);
  return { ingredient_id: l.ingredient_id, name: l.name, unit: l.unit, quantity, cost: l.cost, line_cost: round2(quantity * l.cost) };
};
const costOf = (lines) => round2(lines.reduce((s, l) => s + fromBase(l.qty, l.unit) * l.cost, 0));
const marginOf = (price, cost) => ({ margin: round2(price - cost), margin_pct: price > 0 ? Math.round(((price - cost) / price) * 1000) / 10 : null });

const config = () => ({ allowed: allowed(), enabled: settings.get('recipes_enabled') === 'true', auto_soldout: autoSoldOut() });

/** The owner's switches. Turning auto sold-out off puts back every dish the app had switched off. */
function setConfig(body) {
  const flag = (v, what) => (v === true || v === 'true' ? 'true' : v === false || v === 'false' ? 'false' : fail(400, `${what} must be on or off.`));
  if (body.enabled !== undefined) settings.set('recipes_enabled', flag(body.enabled, 'Recipes'));
  if (body.auto_soldout !== undefined) settings.set('recipes_auto_soldout', flag(body.auto_soldout, 'Auto sold-out'));
  require('./recipe-stock').sync();
  bus.emit(ctx.restaurantId(), 'inventory_updated');
  return config();
}

/** Every dish with its cost and margin, best sellers (last 30 days) first, and how much of the sales the recipes cover. */
function list(offset) {
  const today = localToday(offset);
  const sold = new Map(revenue.build({ from: addDaysStr(today, -(SALES_DAYS - 1)), to: today, offset }).topItems.map(i => [String(i.name).toLowerCase(), i]));
  const byDish = new Map();
  for (const l of repo.allLines()) byDish.set(l.menu_item_id, [...(byDish.get(l.menu_item_id) || []), l]);

  const dishes = menu.list().map(m => {
    const lines = byDish.get(m.id) || [];
    const s = sold.get(m.name.toLowerCase());
    const cost = costOf(lines);
    return {
      id: m.id, name: m.name, category: m.category_name, price: m.price, has_recipe: lines.length > 0, lines: lines.length,
      cost: lines.length ? cost : null, ...(lines.length ? marginOf(m.price, cost) : { margin: null, margin_pct: null }),
      sold: s ? s.qty_sold : 0, revenue: s ? round2(s.revenue) : 0,
    };
  }).sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));

  const total = dishes.reduce((s, d) => s + d.revenue, 0);
  const top = dishes.filter(d => d.sold > 0).slice(0, TOP);
  const covered = dishes.filter(d => d.has_recipe).reduce((s, d) => s + d.revenue, 0);
  return {
    dishes,
    coverage: {
      dishes: dishes.length, with_recipe: dishes.filter(d => d.has_recipe).length, days: SALES_DAYS,
      top_count: top.length, top_with_recipe: top.filter(d => d.has_recipe).length,
      sales_covered_pct: total > 0 ? Math.round((covered / total) * 1000) / 10 : null,
    },
  };
}

function loadDish(id) {
  const m = menu.withCategory(id);
  if (!m) fail(404, 'Dish not found');
  return m;
}

function get(id) {
  const m = loadDish(id);
  const rows = repo.linesFor(id);
  const cost = costOf(rows);
  return { id: m.id, name: m.name, price: m.price, lines: rows.map(lineView), cost, ...marginOf(m.price, cost) };
}

/** Replaces a dish's recipe. `lines`: [{ ingredient_id, quantity }] with the quantity PER PORTION in the ingredient's own unit; empty = no recipe. */
function save(id, body) {
  loadDish(id);
  const input = Array.isArray(body.lines) ? body.lines : [];
  if (input.length > MAX_LINES) fail(400, `A recipe can have at most ${MAX_LINES} ingredients.`);
  const seen = new Set();
  const lines = input.map(l => {
    const ing = ingredients.byId(Number(l.ingredient_id));
    if (!ing) fail(400, 'One of the ingredients was not found.');
    if (seen.has(ing.id)) fail(400, `${ing.name} is listed twice.`);
    seen.add(ing.id);
    const qty = toBase(l.quantity, ing.unit);
    if (qty === null || qty <= 0 || qty > MAX_BASE) fail(400, `Enter how much ${ing.name} one portion needs (a number above 0).`);
    return { ingredientId: ing.id, qty };
  });
  tx(() => repo.replace(id, lines));
  bus.emit(ctx.restaurantId(), 'inventory_updated');
  return get(id);
}

/** Copies another dish's recipe onto this one (replacing what it had). */
function copy(id, fromId) {
  loadDish(id); loadDish(fromId);
  if (id === fromId) fail(400, 'Choose a different dish to copy from.');
  const lines = repo.linesFor(fromId).map(l => ({ ingredientId: l.ingredient_id, qty: l.qty }));
  if (!lines.length) fail(400, 'That dish has no recipe to copy.');
  tx(() => repo.replace(id, lines));
  bus.emit(ctx.restaurantId(), 'inventory_updated');
  return get(id);
}

module.exports = { allowed, enabled, autoSoldOut, config, setConfig, list, get, save, copy };
