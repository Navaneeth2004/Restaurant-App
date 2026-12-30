'use strict';
/**
 * Portion counts on menu items ("100 Alfaham today"). Selling takes portions off, cancelling puts them back, and an item
 * with nothing left becomes Sold Out (the same switch the owner already uses). Counting NEVER stops an order and never
 * changes one: it runs after the order is saved, and if it fails the failure is logged and the order is untouched.
 */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const menu = require('../../repositories/catalog/menu.repo');
const days = require('../../repositories/inventory/count-days.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { localToday, parseOffset, businessOffset } = require('../../lib/local-time');
const { blockedBy } = require('../features/resolve');

const KEY = 'inventory.counts';

/** Is the feature on for the restaurant making this request? */
function enabled() {
  const { restaurant } = ctx.get();
  return Boolean(restaurant) && !blockedBy(restaurant, [KEY]);
}

const today = () => localToday(businessOffset(parseOffset(settings.get('tz_offset_min'))));

/** The day's record of an item: what it started with, what was sold, when it ran out. Never stops an order. */
function log(before, delta) {
  const day = today();
  days.ensure(day, before.id, before.stock_count);
  const after = before.stock_count + delta;
  const soldOut = after <= 0 ? (days.soldOutAt(day, before.id) || new Date().toISOString()) : null;
  days.sale(day, before.id, -delta, soldOut);
}

function apply(lines, sign) {
  if (!enabled()) return;
  try {
    let changed = 0;
    for (const l of lines) {
      const qty = Math.round(Number(l.quantity) * (l.portion_factor ?? 1) * 1000) / 1000;       // half a portion takes half off
      if (!l.menu_item_id || !Number.isFinite(qty) || qty <= 0) continue;
      const before = menu.rawById(l.menu_item_id);
      const moved = menu.adjustCount(l.menu_item_id, sign * qty);
      if (moved && before) { changed += moved; log(before, sign * qty); }
    }
    if (changed) bus.emit(ctx.restaurantId(), 'menu_updated');
  } catch (e) { console.error('[counts] could not update portion counts:', e.message); }
}

/** An order may not take more portions than are left: the waiter hears how many there are. Items that are not counted are never checked. */
function assertEnough(lines) {
  if (!enabled()) return;
  const wanted = new Map();
  for (const l of lines) wanted.set(l.menu_item_id, (wanted.get(l.menu_item_id) || 0) + Number(l.quantity) * (l.portion_factor ?? 1));
  for (const [id, qty] of wanted) {
    const item = menu.rawById(id);
    if (!item || item.stock_count === null || item.stock_count === undefined) continue;
    const left = Math.max(0, item.stock_count);
    if (qty > left) fail(400, left === 0 ? `${item.name} is sold out.` : `Only ${left} ${item.name} left.`, { code: 'not_enough_stock', menu_item_id: id, left });
  }
}

const afterSubmit = (result) => apply(result.additions || [], -1);
const afterCancel = (items) => apply(items || [], 1);

/** Admin: every item with a start amount goes back to it. @returns how many items were reset */
function startOfDay() {
  const day = today();
  const items = menu.withStart();
  const n = menu.resetCounts();
  for (const i of items) days.start(day, i.id, i.stock_start);
  bus.emit(ctx.restaurantId(), 'menu_updated');
  return { reset: n };
}

module.exports = { enabled, assertEnough, afterSubmit, afterCancel, startOfDay };
