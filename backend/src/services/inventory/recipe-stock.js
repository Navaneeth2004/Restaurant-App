'use strict';
/**
 * What recipes do to stock when an order is sent or cancelled. Selling takes each ingredient off stock ('sale'); cancelling gives back
 * exactly what that order line took ('sale_return'). Stock may go below zero: it is only a warning. This runs AFTER the order is saved
 * and if it fails the failure is logged and the order, ticket and bill are untouched.
 */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const tx = require('../../db/tenant/tx');
const ingredients = require('../../repositories/inventory/ingredients.repo');
const repo = require('../../repositories/inventory/recipes.repo');
const recipes = require('./recipes');

const now = () => new Date().toISOString();
const sameLine = (a, b) => a.menu_item_id === b.menu_item_id && (a.note || '') === (b.note || '') && (a.kitchen_id ?? null) === (b.kitchen_id ?? null)
  && (a.variant_id ?? null) === (b.variant_id ?? null) && (a.addons_json ?? null) === (b.addons_json ?? null) && a.price === b.price;

/**
 * Dishes with an ingredient at zero are marked Sold Out (only if the owner chose that), and dishes this switched off come back
 * once every ingredient is in stock again. A dish that a person made Sold Out is never touched.
 */
function sync() {
  try {
    const on = recipes.enabled() && recipes.autoSoldOut();
    const out = on ? new Set(repo.dishesOutOfStock()) : new Set();
    let changed = false;
    for (const id of out) if (repo.isAvailable(id)) { repo.setAuto(id, true); changed = true; }
    for (const d of repo.autoOffDishes()) {
      if (out.has(d.id)) continue;
      const countedOut = d.stock_count !== null && d.stock_count !== undefined && d.stock_count <= 0;
      if (countedOut) repo.markAuto(d.id, false); else repo.setAuto(d.id, false);
      changed = true;
    }
    if (changed) bus.emit(ctx.restaurantId(), 'menu_updated');
  } catch (e) { console.error('[recipes] could not update sold-out dishes:', e.message); }
}

/** @param result of submitOrder: `additions` are what was just added, `order.items` carry the order line ids */
function afterSubmit(result) {
  if (!recipes.enabled()) return;
  try {
    const lines = (result.order && result.order.items) || [];
    tx(() => {
      for (const add of result.additions || []) {
        const qty = Number(add.quantity) * (add.portion_factor ?? 1);       // half a portion uses half the recipe
        if (!add.menu_item_id || !Number.isFinite(qty) || qty <= 0) continue;
        const row = lines.find(l => sameLine(l, add));
        for (const r of repo.linesFor(add.menu_item_id)) {
          ingredients.addMovement({ ingredientId: r.ingredient_id, qty: -Math.round(r.qty * qty), reason: 'sale', unitCost: r.cost, orderItemId: row ? row.id : null, menuItemId: add.menu_item_id, at: now() });
        }
      }
    });
    sync();
    bus.emit(ctx.restaurantId(), 'inventory_updated');
  } catch (e) { console.error('[recipes] could not take stock off for the order:', e.message); }
}

/** @param items the cancelled order lines (with their ids) */
function afterCancel(items) {
  if (!recipes.enabled()) return;
  try {
    tx(() => {
      for (const item of items || []) {
        if (!item.id) continue;
        for (const h of ingredients.heldByOrderItem(item.id)) {
          ingredients.addMovement({ ingredientId: h.ingredient_id, qty: -h.qty, reason: 'sale_return', unitCost: h.unit_cost, orderItemId: item.id, menuItemId: h.menu_item_id, at: now() });
        }
      }
    });
    sync();
    bus.emit(ctx.restaurantId(), 'inventory_updated');
  } catch (e) { console.error('[recipes] could not give stock back for the cancel:', e.message); }
}

module.exports = { afterSubmit, afterCancel, sync };
