'use strict';
/**
 * The figures of a credit note. The bill is worked out twice by the ONE bill calculator: with what was already refunded, and with what is
 * refunded after this note. The credit is the difference, so a note can never carry more tax than the bill did, and the notes of one bill
 * always add up to the bill. The discount and the charges of the original bill shrink in proportion to the items that are left.
 */
const { round2 } = require('../../lib/money');
const { billOf } = require('../billing/bill-lines');

/** The bill of what is LEFT of a closed visit. @param rows closed order rows with `.items`; @param refunded Map(order item id -> quantity refunded) */
function remainingBill(rows, rate, refunded) {
  const original = billOf(rows, { rate });
  const left = rows.map(o => ({ ...o, items: o.items.map(it => ({ ...it, quantity: it.quantity - (refunded.get(it.id) || 0) })).filter(it => it.quantity > 0.0000001) }));
  const kept = billOf(left, { rate });
  const ratio = original.subtotal > 0 ? kept.subtotal / original.subtotal : 0;
  const adjust = {
    discount: original.discountInfo ? { ...original.discountInfo, amount: round2(original.discount * ratio) } : null,
    charges: original.chargeLines.map(c => ({ ...c, amount: round2(c.amount * ratio) })),
    comp: null,
    round_to: original.roundTo,
  };
  return { bill: billOf(left, { rate, adjust }), original };
}

const SLAB_FIELDS = ['items', 'discount', 'charge', 'taxable', 'cgst', 'sgst', 'tax'];

/** What `before` has more than `after`: { subtotal, discount, charges, taxable, nonGst, cgst, sgst, tax, total, slabs } */
function difference(before, after) {
  const left = new Map(after.slabs.map(s => [s.key, s]));
  const slabs = before.slabs.map(s => {
    const o = left.get(s.key);
    const d = { key: s.key, rate: s.rate, mode: s.mode };
    for (const f of SLAB_FIELDS) d[f] = round2(s[f] - (o ? o[f] : 0));
    return d;
  }).filter(s => s.items !== 0 || s.tax !== 0 || s.taxable !== 0);
  const take = (f) => round2(before[f] - after[f]);
  return {
    subtotal: take('subtotal'), discount: take('discount'), charges: take('charges'), taxable: take('taxable'), nonGst: take('nonGst'),
    cgst: take('cgst'), sgst: take('sgst'), tax: take('tax'), total: take('total'), slabs,
  };
}

module.exports = { remainingBill, difference };
