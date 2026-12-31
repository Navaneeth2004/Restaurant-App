'use strict';
/**
 * Turns the order rows of ONE visit (with their `.items`) into the bill the customer pays, through lib/bill-calc.
 * A line uses the rate saved on it; a line without one uses the visit's rate (the rate stored when the visit was closed, or the
 * restaurant's rate while it is still open).
 *
 * What the visit adds on top of its items sits on ONE row of the visit (`adjust_json`):
 *   { discount: { type: 'percent'|'amount', value, amount?, reason, by, approved_by },
 *     charges:  [{ key, label, type, value, amount? }]   or  charges_off: true (the admin waived the restaurant's charges),
 *     comp:     { category, reason, by },
 *     round_to: 1 | 0.5 (the round-off step, written when the visit closes so a closed bill never changes when the setting does) }
 * While the visit is open a percent discount / percent charge is worked out from the items as they are now. Closing writes the
 * worked-out `amount`s into it, so a closed bill reads the same everywhere and forever.
 */
const { calcBill, lineAmount } = require('../../lib/bill-calc');
const { round2 } = require('../../lib/money');
const settings = require('../../repositories/catalog/settings.repo');

const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (_) { return null; } };

/** What is stored on the visit (nothing chosen = all empty). */
function adjustOf(rows) {
  const row = rows.find(o => o.adjust_json);
  const a = (row && parse(row.adjust_json)) || {};
  return { discount: a.discount || null, charges: Array.isArray(a.charges) ? a.charges : null, charges_off: !!a.charges_off, comp: a.comp || null, round_to: Number(a.round_to) || 0 };
}

/** The restaurant's own charges (settings `bill_charges`) that apply to this kind of order. */
function configuredCharges(orderType) {
  const list = parse(settings.get('bill_charges'));
  if (!Array.isArray(list)) return [];
  return list.filter(c => c && (c.applies === 'all' || c.applies === orderType))
    .map(c => ({ key: c.key, label: c.label, type: c.type, value: Number(c.value) }));
}

/** The adjustment of a visit that is still open: what was chosen, plus the restaurant's charges unless they were waived. */
function liveAdjust(rows, orderType = rows[0] && rows[0].order_type) {
  const a = adjustOf(rows);
  const type = orderType === 'parcel' ? 'parcel' : 'dine_in';
  return { ...a, charges: a.charges_off ? [] : (a.charges || configuredCharges(type)), round_to: settings.roundTo() };
}

function linesOf(rows, rate) {
  if (rows.every(o => Array.isArray(o.items))) {
    return rows.flatMap(o => o.items).map(it => ({
      amount: lineAmount(it.price, it.quantity),
      rate: typeof it.tax_percent === 'number' ? it.tax_percent : rate,
      mode: it.tax_mode === 'none' ? 'none' : 'gst',
    }));
  }
  return [{ amount: round2(rows.reduce((s, o) => s + (o.total || 0), 0)), rate, mode: 'gst' }];
}

const amountOf = (x, base) => (typeof x.amount === 'number' ? x.amount : x.type === 'percent' ? round2((base * Number(x.value)) / 100) : round2(Number(x.value) || 0));

/**
 * The calculated bill of a visit, plus `discountInfo` and `chargeLines` (each charge with its rupees) for printing.
 * `adjust` = liveAdjust(rows) for an open visit; closed visits use what is stored.
 */
function billOf(rows, { rate, adjust = { ...adjustOf(rows), charges: adjustOf(rows).charges || [] } }) {
  const lines = linesOf(rows, rate);
  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  const discount = adjust.discount ? Math.min(subtotal, Math.max(0, amountOf(adjust.discount, subtotal))) : 0;
  const base = round2(subtotal - discount);
  const chargeLines = (adjust.charges || []).map(c => ({ key: c.key, label: c.label, type: c.type, value: c.value, amount: Math.max(0, amountOf(c, base)) }));
  const calc = calcBill({ lines, discount, charges: chargeLines, comp: !!adjust.comp, roundTo: Number(adjust.round_to) || 0 });
  return { ...calc, chargeLines: adjust.comp ? [] : chargeLines, discountInfo: adjust.discount && !adjust.comp ? { ...adjust.discount, amount: calc.discount } : null, comp: adjust.comp || null };
}

/** The adjustment with every amount worked out (what closing stores). */
const frozen = (bill) => ({
  discount: bill.discountInfo, comp: bill.comp,
  charges: bill.chargeLines.map(c => ({ key: c.key, label: c.label, type: c.type, value: c.value, amount: c.amount })),
  round_to: bill.roundTo,
});

/** What the apps need to show a bill (the same names everywhere): the figures billOf worked out. */
const summaryOf = (b) => ({
  subtotal: b.subtotal, discount: b.discount, discount_info: b.discountInfo, charges: b.charges, charge_lines: b.chargeLines,
  taxable: b.taxable, non_gst: b.nonGst, tax: b.tax, round_off: b.roundOff, total: b.total, slabs: b.slabs, comp: b.comp, waived: b.waived,
});

module.exports = { billOf, adjustOf, liveAdjust, frozen, linesOf, summaryOf };
