import { addonNames, addonText, qtyLead, qtyText } from './item-text';

const json = JSON.stringify([{ id: 1, name: 'Egg', price: 10 }, { id: 2, name: 'Cheese', price: 20 }]);

test('add-ons come from the saved JSON; unreadable data gives none', () => {
  expect(addonNames({ addons_json: json })).toEqual(['Egg', 'Cheese']);
  expect(addonText({ addons_json: json })).toBe('+ Egg, Cheese');
  expect(addonNames({ addons_json: 'oops' })).toEqual([]);
  expect(addonNames({ addons_json: '{"a":1}' })).toEqual([]);
  expect(addonNames({ addons_json: null })).toEqual([]);
  expect(addonText({})).toBe('');
});

test('a counted line leads with 2×, a weighed line with its weight', () => {
  expect(qtyLead({ quantity: 2 })).toBe('2×');
  expect(qtyLead({ quantity: 1.25, unit: 'kg' })).toBe('1.25 kg ·');
  expect(qtyText({ quantity: 1.25, unit: 'kg' })).toBe('1.25 kg');
});
