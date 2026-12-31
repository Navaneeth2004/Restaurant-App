'use strict';
/**
 * THE bill calculator: lines -> discount -> charges -> tax per rate -> total. Every total on every screen, print and export comes
 * from here (the apps show the server's figures and never work out a bill themselves).
 *
 * Rules:
 *  - A line has an amount (price x quantity, rounded to 2 places), a GST rate, or `mode: 'none'` for items outside GST (liquor ...).
 *  - A discount comes off the items BEFORE tax. It is shared over the rates in proportion to what each rate sells.
 *  - Charges (packing, service, delivery) are taxed like the items: shared over the rates in proportion to the items left after the discount.
 *  - Tax is computed once per rate on that rate's taxable value; CGST is half of it, SGST the rest. Items with no GST carry no tax.
 *  - A complimentary bill waives everything: nothing to pay, no tax.
 *  - Round-off (optional, `roundTo` = 1 or 0.5 rupees): the total is rounded to the nearest step AFTER tax; the difference is shown as its own line
 *    (`roundOff`) and is not part of any taxable value or tax.
 *  - A bill with one rate, no discount and no charges gives exactly the numbers the app always gave: tax on the subtotal, total = subtotal + tax.
 */
const { round2, splitGst } = require('./money');

const paise = (n) => Math.round(Number(n) * 100);

/** Splits `total` (in rupees) into parts proportional to `weights`, to the paisa, the parts adding up exactly (largest remainder). */
function allocate(total, weights) {
  const cents = paise(total);
  const sum = weights.reduce((s, w) => s + w, 0);
  if (!weights.length) return [];
  if (sum <= 0) return weights.map((_, i) => (i === 0 ? cents / 100 : 0));
  const raw = weights.map(w => (cents * w) / sum);
  const parts = raw.map(Math.floor);
  let left = cents - parts.reduce((s, p) => s + p, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0 && k < order.length; k++, left--) parts[order[k].i] += 1;
  return parts.map(p => p / 100);
}

const lineAmount = (price, quantity) => round2(Number(price) * Number(quantity));
const slabKey = (line) => (line.mode === 'none' ? 'none' : String(Number(line.rate) || 0));

/**
 * @param lines    [{ amount, rate, mode }]  mode 'none' = no GST
 * @param discount rupees off before tax (already worked out), 0 for none
 * @param charges  [{ amount }]
 * @param comp     true = complimentary
 * @param roundTo  rupees to round the total to (0 = no rounding)
 * @returns { subtotal, discount, charges, slabs: [{ key, rate, mode, items, discount, charge, taxable, cgst, sgst, tax }],
 *            taxable (GST items only), nonGst, cgst, sgst, tax, total, roundOff, roundTo, waived }
 */
function calcBill({ lines, discount = 0, charges = [], comp = false, roundTo = 0 }) {
  const byKey = new Map();
  for (const l of lines) {
    const key = slabKey(l);
    if (!byKey.has(key)) byKey.set(key, { key, rate: l.mode === 'none' ? 0 : Number(l.rate) || 0, mode: l.mode === 'none' ? 'none' : 'gst', items: 0 });
    byKey.get(key).items = round2(byKey.get(key).items + l.amount);
  }
  const slabs = [...byKey.values()].sort((a, b) => (a.mode === b.mode ? a.rate - b.rate : a.mode === 'gst' ? -1 : 1));
  const subtotal = round2(slabs.reduce((s, x) => s + x.items, 0));

  const off = comp ? subtotal : Math.min(subtotal, Math.max(0, round2(discount)));
  const chargeSum = comp ? 0 : round2(charges.reduce((s, c) => s + Math.max(0, Number(c.amount) || 0), 0));

  const offParts = allocate(off, slabs.map(x => paise(x.items)));
  slabs.forEach((x, i) => { x.discount = offParts[i]; x.net = round2(x.items - x.discount); });
  const weights = slabs.map(x => paise(x.net));
  const chargeParts = allocate(chargeSum, weights.some(w => w > 0) ? weights : slabs.map(x => paise(x.items)));
  for (const [i, x] of slabs.entries()) {
    x.charge = chargeParts[i] || 0;
    x.taxable = round2(x.net + x.charge);
    if (x.mode === 'gst') Object.assign(x, splitGst(x.taxable, x.rate)); else Object.assign(x, { cgst: 0, sgst: 0, tax: 0 });
    delete x.net;
  }

  const sum = (f) => round2(slabs.reduce((s, x) => s + f(x), 0));
  const taxable = sum(x => (x.mode === 'gst' ? x.taxable : 0));
  const nonGst = sum(x => (x.mode === 'none' ? x.taxable : 0));
  const tax = sum(x => x.tax);
  const exact = round2(taxable + nonGst + tax);
  const step = comp ? 0 : paise(roundTo);
  const total = step > 0 ? Math.round(paise(exact) / step) * step / 100 : exact;
  return {
    subtotal, discount: off, charges: chargeSum, slabs, taxable, nonGst, cgst: sum(x => x.cgst), sgst: sum(x => x.sgst), tax,
    total: round2(total), roundOff: round2(total - exact), roundTo: step > 0 ? roundTo : 0, waived: comp ? subtotal : 0,
  };
}

module.exports = { calcBill, allocate, lineAmount };
