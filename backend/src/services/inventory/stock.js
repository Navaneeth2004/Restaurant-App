'use strict';
/**
 * Raw-material stock: ingredients, deliveries, wastage and stocktakes. Stock is never edited, only added to (a movement), so
 * who changed what and when is always on record. Nothing here touches orders, bills or the menu.
 */
const tx = require('../../db/tenant/tx');
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const { clip, limitParam } = require('../../lib/input');
const { UNITS, MAX_BASE, isUnit, toBase, fromBase } = require('../../lib/units');
const repo = require('../../repositories/inventory/ingredients.repo');
const limits = require('../restaurants/limits');
const recipeStock = require('./recipe-stock');

const MAX_INGREDIENTS = 1000;
const MAX_COST = 1000000;
const who = () => { const s = ctx.get().staff; return s && s.name ? String(s.name).slice(0, 60) : ''; };
const now = () => new Date().toISOString();
/** Costs, values and the setup of the list are for the admin; waiters and the kitchen only see and record stock. */
const isAdmin = () => { const s = ctx.get().staff; return Boolean(s) && s.role === 'admin'; };

/** What the screens get: amounts in the ingredient's own unit. */
const view = (i) => ({
  id: i.id, name: i.name, unit: i.unit, stock: fromBase(i.stock, i.unit), low_level: fromBase(i.low_level, i.unit),
  ...(isAdmin() ? { cost: i.cost } : {}),
  low: i.stock <= i.low_level, empty: i.stock <= 0,
});

function list() {
  const items = repo.list().map(view);
  return { ingredients: items, low_count: items.filter(i => i.low).length, units: UNITS, can_manage: isAdmin() };
}

function amount(value, unit, what, { allowZero = false } = {}) {
  const base = toBase(value, unit);
  if (base === null || base < 0 || base > MAX_BASE || (!allowZero && base === 0)) {
    fail(400, `${what} must be a number${allowZero ? ' (0 or more)' : ' above 0'}.`);
  }
  return base;
}

function fields(body, existing) {
  const name = clip(body.name !== undefined ? body.name : existing && existing.name, 60);
  if (!name) fail(400, 'Please enter a name.');
  const unit = body.unit !== undefined ? body.unit : existing && existing.unit;
  if (!isUnit(unit)) fail(400, 'Choose a unit (kg, g, l, ml or pcs).');
  if (existing && existing.unit !== unit && existing.stock !== 0) fail(400, 'The unit cannot change while there is stock. Record the stock out first.');
  const lowLevel = body.low_level === undefined || body.low_level === ''
    ? (existing ? existing.low_level : 0) : amount(body.low_level, unit, 'The low-stock level', { allowZero: true });
  const costNum = body.cost === undefined || body.cost === '' ? (existing ? existing.cost : 0) : Number(body.cost);
  if (!Number.isFinite(costNum) || costNum < 0 || costNum > MAX_COST) fail(400, 'The cost must be a number (0 or more).');
  return { name, unit, lowLevel, cost: costNum };
}

function load(id) {
  const row = repo.byId(id);
  if (!row) fail(404, 'Ingredient not found');
  return row;
}

function create(body) {
  const f = fields(body, null);
  if (repo.nameTaken(f.name)) fail(400, `"${f.name}" is already in the list.`);
  if (repo.count() >= MAX_INGREDIENTS) fail(403, `At most ${MAX_INGREDIENTS} ingredients.`);
  const lim = limits.check(ctx.get().restaurant, 'max_ingredients', repo.count());
  if (!lim.ok) fail(403, `Your plan allows up to ${lim.limit} ingredients.`, { code: 'plan_limit' });
  return tx(() => {
    const id = repo.insert(f);
    if (body.opening !== undefined && body.opening !== '') {
      const qty = amount(body.opening, f.unit, 'The opening stock', { allowZero: true });
      if (qty > 0) repo.addMovement({ ingredientId: id, qty, reason: 'opening', note: 'Opening stock', by: who(), at: now() });
    }
    return view(repo.byId(id));
  });
}

function update(id, body) {
  const existing = load(id);
  const f = fields(body, existing);
  if (repo.nameTaken(f.name, id)) fail(400, `"${f.name}" is already in the list.`);
  repo.update(id, f);
  return view(repo.byId(id));
}

function remove(id) { load(id); repo.archive(id); recipeStock.sync(); return { success: true }; }

/** A delivery: one or more lines, optionally with the price paid (which becomes the ingredient's current cost). */
function receive(body) {
  const lines = Array.isArray(body.lines) ? body.lines : [];
  if (!lines.length || lines.length > 100) fail(400, 'Add at least one item received.');
  const supplier = clip(body.supplier, 60);
  const note = clip(body.note, 200);
  const out = tx(() => {
    for (const l of lines) {
      const ing = load(Number(l.ingredient_id));
      const qty = amount(l.quantity, ing.unit, 'The quantity received');
      let unitCost = null;
      if (isAdmin() && l.cost !== undefined && l.cost !== '') {
        unitCost = Number(l.cost);
        if (!Number.isFinite(unitCost) || unitCost < 0 || unitCost > MAX_COST) fail(400, 'The cost must be a number (0 or more).');
      }
      repo.addMovement({ ingredientId: ing.id, qty, reason: 'purchase', unitCost, supplier, note, by: who(), at: now() });
      if (unitCost !== null) repo.setCost(ing.id, unitCost);
    }
    return list();
  });
  recipeStock.sync();
  return out;
}

function wastage(body) {
  const ing = load(Number(body.ingredient_id));
  const qty = amount(body.quantity, ing.unit, 'The quantity');
  repo.addMovement({ ingredientId: ing.id, qty: -qty, reason: 'wastage', unitCost: ing.cost, note: clip(body.reason, 200), by: who(), at: now() });
  recipeStock.sync();
  return view(repo.byId(ing.id));
}

/** Counted amounts replace what the app thought was there: the difference is recorded as a movement. */
function stocktake(body) {
  const counts = Array.isArray(body.counts) ? body.counts : [];
  if (!counts.length || counts.length > MAX_INGREDIENTS) fail(400, 'Enter at least one counted amount.');
  const out = tx(() => {
    let fixed = 0;
    for (const c of counts) {
      const ing = load(Number(c.ingredient_id));
      const counted = amount(c.counted, ing.unit, `The count for ${ing.name}`, { allowZero: true });
      const diff = counted - ing.stock;
      if (diff !== 0) { repo.addMovement({ ingredientId: ing.id, qty: diff, reason: 'stocktake', unitCost: ing.cost, note: clip(body.note, 200) || 'Stock count', by: who(), at: now() }); fixed++; }
    }
    return { ...list(), corrected: fixed };
  });
  recipeStock.sync();
  return out;
}

function history(id, limit) {
  const ing = load(id);
  return repo.history(id, limitParam(limit, 50, 200)).map(m => ({
    id: m.id, reason: m.reason, quantity: fromBase(m.qty, ing.unit), unit_cost: isAdmin() ? m.unit_cost : null, supplier: m.supplier, note: m.note, by: m.by_name, at: m.created_at,
  }));
}

/** Names of ingredients at or below their low level (for the daily email). */
const lowList = () => list().ingredients.filter(i => i.low).map(i => ({ name: i.name, stock: i.stock, unit: i.unit }));

module.exports = { isAdmin, list, create, update, remove, receive, wastage, stocktake, history, lowList };
