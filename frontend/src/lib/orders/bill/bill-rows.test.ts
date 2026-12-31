import { totalRows } from './bill-rows';

const slab = (rate: number, mode: 'gst' | 'none', tax = 0) => ({ key: String(rate), rate, mode, items: 0, discount: 0, charge: 0, taxable: 0, cgst: tax / 2, sgst: tax / 2, tax });

test('a plain bill keeps its two lines: subtotal and GST', () => {
  const rows = totalRows({ subtotal: 200, tax: 10, total: 210 }, 5, false);
  expect(rows.map(r => [r.label, r.amount])).toEqual([['Subtotal', 200], ['GST (5%)', 10]]);
});

test('a customer GSTIN adds the CGST + SGST split', () => {
  expect(totalRows({ subtotal: 200, tax: 10, total: 210 }, 5, true)[1].detail).toBe('CGST 2.5% + SGST 2.5%');
});

test('discount, charges, one line per rate and the part outside GST', () => {
  const rows = totalRows({
    subtotal: 400, discount: 40, discount_info: { type: 'percent', value: 10, reason: 'x', by: 'a' },
    charge_lines: [{ label: 'Service', type: 'percent', value: 10, amount: 36 }], non_gst: 100, tax: 19.8, total: 415.8,
    slabs: [slab(5, 'gst', 7.2), slab(18, 'gst', 12.6), slab(0, 'none')],
  }, 5, false);
  expect(rows.map(r => [r.label, r.amount, r.kind])).toEqual([
    ['Subtotal', 400, 'plain'], ['Discount (10%)', 40, 'minus'], ['Service', 36, 'plain'],
    ['GST 5%', 7.2, 'plain'], ['GST 18%', 12.6, 'plain'], ['Not under GST', 100, 'note'],
  ]);
});

test('a complimentary bill shows what was waived and no GST line when nothing is taxed', () => {
  const rows = totalRows({ subtotal: 200, discount: 200, comp: { category: 'owner', reason: 'r', by: 'a' }, tax: 0, total: 0, slabs: [slab(5, 'gst')] }, 5, false);
  expect(rows.map(r => [r.label, r.amount])).toEqual([['Subtotal', 200], ['Complimentary', 200], ['GST (5%)', 0]]);
});

test('a bill of only non-GST items has no GST line', () => {
  const rows = totalRows({ subtotal: 300, tax: 0, total: 300, non_gst: 300, slabs: [slab(0, 'none')] }, 5, false);
  expect(rows.map(r => r.label)).toEqual(['Subtotal', 'Not under GST']);
});

test('a rounded bill shows its round-off as its own line: added, or taken off', () => {
  const up = totalRows({ subtotal: 100, tax: 5, total: 105.3, round_off: 0.3 }, 5, false);
  expect(up.find(r => r.label === 'Round off')).toEqual({ label: 'Round off', amount: 0.3, kind: 'plain' });
  const down = totalRows({ subtotal: 100, tax: 5, total: 104.7, round_off: -0.3 }, 5, false);
  expect(down.find(r => r.label === 'Round off')).toEqual({ label: 'Round off', amount: 0.3, kind: 'minus' });
  expect(totalRows({ subtotal: 100, tax: 5, total: 105, round_off: 0 }, 5, false).some(r => r.label === 'Round off')).toBe(false);
});
