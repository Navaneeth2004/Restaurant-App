'use strict';
/** Suite: the bill calculator (pure): one rate = the old numbers, discount, charges, several rates, no-GST items, complimentary */
const { calcBill, allocate } = require('../../src/lib/bill-calc');
const { withTax } = require('../../src/lib/money');

module.exports = async (t) => {
  const { check } = t;
  console.log('\n[bill calculator]');
  const L = (amount, rate = 5, mode) => ({ amount, rate, mode });

  for (const [sub, rate] of [[100, 5], [233.33, 5], [999.99, 18], [0.5, 12], [1234.56, 5], [45, 0]]) {
    const b = calcBill({ lines: [L(sub, rate)] });
    check(`one rate, no extras: ${sub} at ${rate}% equals the old withTax`, b.total === withTax(sub, rate) && b.subtotal === sub, b);
  }

  let b = calcBill({ lines: [L(200, 5)], discount: 20 });
  check('a discount comes off before tax', b.taxable === 180 && b.tax === 9 && b.total === 189, b);
  b = calcBill({ lines: [L(100, 5)], discount: 500 });
  check('a discount can never be more than the items', b.discount === 100 && b.total === 0, b);
  b = calcBill({ lines: [L(200, 5)], charges: [{ amount: 20 }, { amount: 10 }] });
  check('charges are added before tax and taxed like the items', b.charges === 30 && b.taxable === 230 && b.tax === 11.5 && b.total === 241.5, b);
  b = calcBill({ lines: [L(200, 5)], discount: 20, charges: [{ amount: 18 }] });
  check('discount first, then charges: (200-20+18) at 5%', b.taxable === 198 && b.tax === 9.9 && b.total === 207.9, b);

  b = calcBill({ lines: [L(100, 5), L(100, 18)] });
  check('two rates are taxed separately', b.slabs.length === 2 && b.tax === 23 && b.cgst === 11.5 && b.sgst === 11.5 && b.total === 223, b);
  b = calcBill({ lines: [L(100, 5), L(300, 18)], discount: 40 });
  const parts = b.slabs.map(s => s.discount);
  check('a discount is shared over the rates in proportion', parts[0] === 10 && parts[1] === 30 && b.discount === 40, b);
  check('the shares add up exactly', allocate(100, [1, 1, 1]).reduce((s, x) => s + x, 0) === 100 && allocate(0.05, [1, 1, 1]).reduce((s, x) => Math.round((s + x) * 100) / 100, 0) === 0.05);

  b = calcBill({ lines: [L(100, 5), L(100, 0, 'none')] });
  check('an item with no GST carries no tax and is kept apart', b.taxable === 100 && b.nonGst === 100 && b.tax === 5 && b.total === 205, b);
  b = calcBill({ lines: [L(100, 5), L(100, 0, 'none')], charges: [{ amount: 20 }] });
  check('a charge is shared with the no-GST items too', b.slabs.find(s => s.mode === 'none').charge === 10 && b.total === 100 + 10 + 100 + 10 + 5.5, b);

  b = calcBill({ lines: [L(450, 5), L(100, 18)], comp: true, charges: [{ amount: 50 }], discount: 10 });
  check('a complimentary bill is zero everywhere and says what was waived', b.total === 0 && b.tax === 0 && b.waived === 550 && b.charges === 0, b);

  b = calcBill({ lines: [L(0.01, 5)] });
  check('a one-paisa bill does not break', b.total === 0.01, b);
  b = calcBill({ lines: [L(33.33, 5), L(33.33, 12), L(33.34, 18)], discount: 10, charges: [{ amount: 7 }] });
  check('paise always add up: total = taxable + no-GST + tax', Math.abs(b.total - (b.taxable + b.nonGst + b.tax)) < 0.0001 && Math.abs(b.slabs.reduce((s, x) => s + x.discount, 0) - 10) < 0.0001, b);
};
