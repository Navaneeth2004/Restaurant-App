'use strict';
/**
 * Numbers worked out from the stock ledger. Without recipes the app does not take stock off for sales, so what a stocktake
 * finds missing is everything that was used or lost since the last count: it is shown as "used", never as theft.
 */
const { round2 } = require('../../../lib/money');
const { localDayOf } = require('../../../lib/local-time');
const { fromBase } = require('../../../lib/units');

const DAY_MS = 86400000;
const bump = (map, key, init) => map[key] || (map[key] = init);

/** A movement with its amount in the ingredient's own unit, its day and its price (the one saved with it, else today's). */
function shape(m, offset) {
  const qty = fromBase(m.qty, m.unit);
  const cost = m.unit_cost !== null && m.unit_cost !== undefined ? m.unit_cost : m.cost;
  return { ...m, quantity: qty, price: cost, priced: m.unit_cost !== null && m.unit_cost !== undefined, day: localDayOf(m.created_at, offset), value: round2(Math.abs(qty) * cost) };
}

function purchases(rows) {
  const byIng = {}, bySup = {}, daily = {};
  let total = 0, unpriced = 0;
  for (const m of rows) {
    const v = m.priced ? m.value : 0;
    if (!m.priced) unpriced += 1;
    total += v;
    const i = bump(byIng, m.ingredient_id, { id: m.ingredient_id, name: m.name, unit: m.unit, quantity: 0, value: 0, deliveries: 0 });
    i.quantity += m.quantity; i.value += v; i.deliveries += 1;
    const s = bump(bySup, m.supplier || 'Not entered', { supplier: m.supplier || 'Not entered', value: 0, deliveries: 0 });
    s.value += v; s.deliveries += 1;
    bump(daily, m.day, { date: m.day, value: 0 }).value += v;
  }
  const fix = (o) => ({ ...o, value: round2(o.value), quantity: Math.round(o.quantity * 1000) / 1000 });
  return {
    total_value: round2(total), unpriced,
    by_ingredient: Object.values(byIng).map(fix).sort((a, b) => b.value - a.value),
    by_supplier: Object.values(bySup).map(fix).sort((a, b) => b.value - a.value),
    daily: Object.values(daily).map(fix).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/** Latest delivery price against the one before it, for every ingredient bought at least twice with a price. */
function priceChanges(allPurchases, from, to) {
  const last = {};
  for (const m of allPurchases) if (m.priced) (last[m.ingredient_id] = last[m.ingredient_id] || []).push(m);
  const out = [];
  for (const list of Object.values(last)) {
    if (list.length < 2) continue;
    const [prev, cur] = list.slice(-2);
    if (cur.day < from || cur.day > to || !prev.price) continue;
    const pct = Math.round(((cur.price - prev.price) / prev.price) * 1000) / 10;
    out.push({ id: cur.ingredient_id, name: cur.name, unit: cur.unit, from: prev.price, to: cur.price, pct, at: cur.created_at });
  }
  return out.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
}

function wastage(rows, purchaseTotal) {
  const byIng = {}, byReason = {}, byPerson = {}, daily = {};
  let total = 0;
  for (const m of rows) {
    total += m.value;
    const i = bump(byIng, m.ingredient_id, { id: m.ingredient_id, name: m.name, unit: m.unit, quantity: 0, value: 0, events: 0 });
    i.quantity += -m.quantity; i.value += m.value; i.events += 1;
    const why = m.note || 'Other';
    const r = bump(byReason, why, { reason: why, events: 0, value: 0 }); r.events += 1; r.value += m.value;
    const who = m.by_name || 'Not recorded';
    const p = bump(byPerson, who, { name: who, events: 0, value: 0 }); p.events += 1; p.value += m.value;
    bump(daily, m.day, { date: m.day, value: 0 }).value += m.value;
  }
  const fix = (o) => ({ ...o, value: round2(o.value), ...(o.quantity !== undefined ? { quantity: Math.round(o.quantity * 1000) / 1000 } : {}) });
  const sort = (a, b) => b.value - a.value;
  return {
    total_value: round2(total), pct_of_purchases: purchaseTotal > 0 ? Math.round((total / purchaseTotal) * 1000) / 10 : null,
    by_ingredient: Object.values(byIng).map(fix).sort(sort), by_reason: Object.values(byReason).map(fix).sort(sort),
    by_person: Object.values(byPerson).map(fix).sort(sort),
    daily: Object.values(daily).map(fix).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/**
 * Every stocktake with what the app expected, what was counted and the days since the previous count (or first entry).
 * What is missing is what was used (or lost) in between. @returns { counts: [...], rate: { ingredientId: perDay } }
 */
function stocktakes(all) {
  const counts = [], rate = {}, base = {}, balance = {};
  for (const m of all) {
    const id = m.ingredient_id;
    if (base[id] === undefined) base[id] = Date.parse(m.created_at);
    balance[id] = (balance[id] || 0) + m.quantity;
    if (m.reason !== 'stocktake') continue;
    const counted = Math.round(balance[id] * 1000) / 1000;
    const expected = Math.round((counted - m.quantity) * 1000) / 1000;
    const days = (Date.parse(m.created_at) - base[id]) / DAY_MS;
    const used = m.quantity < 0 ? -m.quantity : 0;
    if (days >= 0.5 && m.quantity <= 0) rate[id] = used / days;
    counts.push({
      id: m.id, ingredient_id: id, name: m.name, unit: m.unit, at: m.created_at, day: m.day, by: m.by_name, expected, counted,
      diff: m.quantity, used, days: Math.round(days * 10) / 10, value: m.value,
    });
    base[id] = Date.parse(m.created_at);
  }
  return { counts, rate };
}

module.exports = { shape, purchases, priceChanges, wastage, stocktakes };
