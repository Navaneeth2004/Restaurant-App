import { addLine, addToCart, changeQty, decreaseItem, itemQuantity, setHold, setKitchen, setNote, stockUse, WEIGHT_STEP } from './cart';
import type { CartLine } from './cart';

const wings = { id: 1, name: 'Wings', price: 5 };

test('a line sent to another kitchen stays separate from the plain line, and can go back', () => {
  const moved = setKitchen(addToCart([], wings), 0, 2);
  expect(moved[0].kitchen_id).toBe(2);
  const next = addToCart(moved, wings);
  expect(next).toHaveLength(2);
  expect(itemQuantity(next, 1)).toBe(2);
  expect(setKitchen(moved, 0, null)[0].kitchen_id).toBeNull();
});

test('adding the same item increments its plain line', () => {
  const a = addToCart(addToCart([], wings), wings);
  expect(a).toEqual([{ menu_item_id: 1, name: 'Wings', price: 5, quantity: 2, note: '' }]);
});

test('a line with a note stays separate', () => {
  const withNote = setNote(addToCart([], wings), 0, 'spicy');
  const next = addToCart(withNote, wings);
  expect(next).toHaveLength(2);
  expect(itemQuantity(next, 1)).toBe(2);
});

test('changeQty removes a line that reaches zero and never mutates', () => {
  const start = addToCart([], wings);
  const frozen = JSON.stringify(start);
  expect(changeQty(start, 0, -1)).toEqual([]);
  expect(JSON.stringify(start)).toBe(frozen);
});

test('decreaseItem prefers the plain line, else the last line', () => {
  let lines = addToCart([], wings);
  lines = setNote(lines, 0, 'a');
  lines = addToCart(lines, wings);
  lines = decreaseItem(lines, 1);
  expect(lines.map(l => l.note)).toEqual(['a']);
  expect(decreaseItem(lines, 99)).toEqual(lines);
});

const half: CartLine = { menu_item_id: 2, name: 'Biryani (Half)', price: 70, quantity: 1, note: '', variant_id: 10, addon_ids: [], portion_factor: 0.5 };

test('the same dish chosen again is added to its line; another portion or add-on is a new line', () => {
  const once = addLine([], half);
  expect(addLine(once, half)[0].quantity).toBe(2);
  expect(addLine(once, { ...half, variant_id: 11, price: 120, portion_factor: 1 })).toHaveLength(2);
  expect(addLine(once, { ...half, addon_ids: [50], price: 80 })).toHaveLength(2);
});

test('a plain tap on an item never joins a line that has a portion or add-ons', () => {
  const next = addToCart(addLine([], half), { id: 2, name: 'Biryani', price: 120 });
  expect(next).toHaveLength(2);
});

test('a weighed line moves by a quarter per tap without floating-point drift, and goes at zero', () => {
  const fish: CartLine = { menu_item_id: 3, name: 'Fish', price: 400, quantity: 0.5, note: '', unit: 'kg' };
  expect(WEIGHT_STEP).toBe(0.25);
  expect(changeQty([fish], 0, 1)[0].quantity).toBe(0.75);
  expect(changeQty([{ ...fish, quantity: 0.1 }], 0, 1)[0].quantity).toBe(0.35);
  expect(changeQty([{ ...fish, quantity: 0.25 }], 0, -1)).toEqual([]);
  expect(addLine([fish], { ...fish, quantity: 0.1 })[0].quantity).toBe(0.6);
});

test('counted stock is used up by the share of a portion: two halves use one portion', () => {
  expect(stockUse([{ ...half, quantity: 2 }], 2)).toBe(1);
  expect(stockUse([{ ...half, quantity: 2 }, { menu_item_id: 2, name: 'Biryani', price: 120, quantity: 1, note: '' }], 2)).toBe(2);
  expect(stockUse([half], 99)).toBe(0);
});

test('a held line stays apart from the plain one and can be released', () => {
  const held = setHold(addToCart([], wings), 0, true);
  expect(held[0].hold).toBe(true);
  const next = addToCart(held, wings);
  expect(next).toHaveLength(2);
  expect(itemQuantity(next, 1)).toBe(2);
  expect(setHold(held, 0, false)[0].hold).toBe(false);
});
