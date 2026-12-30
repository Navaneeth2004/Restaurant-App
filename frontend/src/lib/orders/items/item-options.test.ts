import type { MenuItem } from 'types/restaurant/catalog';
import { lineFor, missingGroups, needsChoice, offeredGroups, sameDish, showQuantity, unitPrice } from './item-options';

const base: MenuItem = { id: 1, name: 'Biryani', description: '', price: 120, category_id: 1, category_name: 'Mains', image_path: null, available: 1 };
const half = { id: 10, name: 'Half', price: 70, portion_factor: 0.5, available: 1 };
const full = { id: 11, name: 'Full', price: 120, portion_factor: 1, available: 1 };
const extras = { id: 5, name: 'Extras', required: 0, multiple: 1, addons: [{ id: 50, name: 'Egg', price: 10, available: 1 }, { id: 51, name: 'Raita', price: 15, available: 0 }] };
const spice = { id: 6, name: 'Spice', required: 1, multiple: 0, addons: [{ id: 60, name: 'Hot', price: 0, available: 1 }] };

test('a plain item is added at once; portions, add-ons, weight and open price each need a choice', () => {
  expect(needsChoice(base)).toBe(false);
  expect(needsChoice({ ...base, variants: [half, full] })).toBe(true);
  expect(needsChoice({ ...base, addon_groups: [extras] })).toBe(true);
  expect(needsChoice({ ...base, sold_by: 'weight', unit: 'kg' })).toBe(true);
  expect(needsChoice({ ...base, open_max: 500 })).toBe(true);
  expect(needsChoice({ ...base, variants: [{ ...half, available: 0 }] })).toBe(false);   // an unavailable portion is not offered
});

test('add-ons that are switched off are not offered, and a group with none left disappears', () => {
  expect(offeredGroups({ ...base, addon_groups: [extras] })[0].addons.map(a => a.name)).toEqual(['Egg']);
  expect(offeredGroups({ ...base, addon_groups: [{ ...extras, addons: [{ id: 51, name: 'Raita', price: 15, available: 0 }] }] })).toEqual([]);
});

test('the price is the portion plus the add-ons, or what was typed for an open item', () => {
  expect(unitPrice(base, half, [{ id: 50, name: 'Egg', price: 10, available: 1 }], 0)).toBe(80);
  expect(unitPrice(base, null, [], 0)).toBe(120);
  expect(unitPrice({ ...base, open_max: 500 }, null, [], 99.5)).toBe(99.5);
});

test('a required group with no choice is reported, and the cart line carries the portion, add-ons and price', () => {
  const item = { ...base, variants: [half, full], addon_groups: [extras, spice] };
  expect(missingGroups(item, [50])).toEqual(['Spice']);
  expect(missingGroups(item, [60])).toEqual([]);
  const line = lineFor(item, { variant: half, addonIds: [50, 60], quantity: 2, typedPrice: 0 });
  expect(line).toMatchObject({ menu_item_id: 1, name: 'Biryani (Half)', price: 80, quantity: 2, variant_id: 10, addon_ids: [50, 60], addon_names: ['Egg', 'Hot'], unit: null, portion_factor: 0.5 });
});

test('a weighed item carries its unit; the same dish is the same portion, add-ons and price', () => {
  const fish = { ...base, name: 'Fish', price: 400, sold_by: 'weight' as const, unit: 'kg' };
  expect(lineFor(fish, { variant: null, addonIds: [], quantity: 0.75, typedPrice: 0 })).toMatchObject({ unit: 'kg', quantity: 0.75, price: 400 });
  const a = lineFor({ ...base, addon_groups: [extras] }, { variant: null, addonIds: [50], quantity: 1, typedPrice: 0 });
  expect(sameDish(a, { ...a, quantity: 3 })).toBe(true);
  expect(sameDish(a, { ...a, addon_ids: [] })).toBe(false);
  expect(sameDish(a, { ...a, variant_id: 10 })).toBe(false);
  expect(sameDish(a, { ...a, price: 99 })).toBe(false);
});

test('quantities show whole numbers plainly and weights with their unit', () => {
  expect(showQuantity(3)).toBe('3');
  expect(showQuantity(0.75, 'kg')).toBe('0.75 kg');
  expect(showQuantity(1.2500001, 'kg')).toBe('1.25 kg');
});
