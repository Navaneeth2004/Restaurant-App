import { complete, evenly, guestSubtotal, left, partsOf, type SplitItem } from './split-input';

const item = (id: number, name: string, price: number, quantity: number, unit: string | null = null): SplitItem => ({ id, menu_item_id: id, name, price, quantity, note: '', unit });
const items = [item(1, 'Biryani', 200, 3), item(2, 'Lassi', 60, 1), item(3, 'Fish', 600, 1.5, 'kg')];

test('sharing evenly gives every item out in full and every guest something', () => {
  const shares = evenly(items, 2);
  expect(items.every(i => Math.abs(left(shares, i, 2)) < 0.0005)).toBe(true);
  expect(complete(items, shares, 2)).toBe(true);
  expect(shares['1:0']).toBe(2);       // 3 biryani: 2 + 1
  expect(shares['1:1']).toBe(1);
  expect(shares['2:1']).toBe(1);       // the single lassi goes to the next guest: items go round
  expect(shares['3:0'] + shares['3:1']).toBeCloseTo(1.5);
});

test('items are not complete until every one is shared out and nobody is left empty', () => {
  expect(complete(items, { '1:0': 3, '2:0': 1, '3:0': 1.5 }, 2)).toBe(false);
  expect(complete(items, { '1:0': 2, '2:0': 1, '3:0': 1.5, '1:1': 1 }, 2)).toBe(true);
  expect(complete(items, { '1:0': 1, '1:1': 1, '2:0': 1, '3:0': 1.5 }, 2)).toBe(false);
});

test('a guest\'s subtotal and the request follow the shares', () => {
  const shares = { '1:0': 2, '2:0': 1, '1:1': 1, '3:1': 1.5 };
  expect(guestSubtotal(items, shares, 0)).toBe(460);
  expect(guestSubtotal(items, shares, 1)).toBe(1100);
  expect(partsOf(items, shares, 2, ['cash', 'upi'])).toEqual([
    { lines: [{ item_id: 1, quantity: 2 }, { item_id: 2, quantity: 1 }], payment_method: 'cash' },
    { lines: [{ item_id: 1, quantity: 1 }, { item_id: 3, quantity: 1.5 }], payment_method: 'upi' },
  ]);
});
