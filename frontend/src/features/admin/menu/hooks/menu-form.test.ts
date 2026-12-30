import { buildMenuFormData, MenuFormValues, startValues, validateMenuForm, variantInputs } from './menu-form';

const base: MenuFormValues = { ...startValues(undefined, '2'), name: ' Wings ', price: '0' };

test('a price of 0 is valid and is sent as "0" (not as an empty string)', () => {
  expect(validateMenuForm(base)).toBeNull();
  expect(buildMenuFormData(base).get('price')).toBe('0');
  expect(buildMenuFormData(base).get('name')).toBe('Wings');
  expect(buildMenuFormData(base).get('kitchen_id')).toBe('');
  expect(buildMenuFormData({ ...base, kitchenId: '3' }).get('kitchen_id')).toBe('3');
});
test('validation messages', () => {
  expect(validateMenuForm({ ...base, name: ' ' })).toMatch(/name/);
  expect(validateMenuForm({ ...base, price: '' })).toMatch(/price/);
  expect(validateMenuForm({ ...base, price: '-1' })).toMatch(/price/);
  expect(validateMenuForm({ ...base, categoryId: '' })).toMatch(/category/);
  const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'a.png');
  expect(validateMenuForm({ ...base, image: big })).toMatch(/5 MB/);
});
test('only a newly picked photo is sent; the server cannot remove a saved one so nothing like remove_image is sent', () => {
  expect(buildMenuFormData(base).get('image')).toBeNull();
  expect(buildMenuFormData(base).get('remove_image')).toBeNull();
  const f = new File(['x'], 'a.png');
  expect(buildMenuFormData({ ...base, image: f }).get('image')).toBeInstanceOf(File);
});
test('portion counts: empty means not counted, otherwise a whole number', () => {
  expect(validateMenuForm({ ...base, stockCount: '100', stockStart: '100' })).toBeNull();
  expect(validateMenuForm({ ...base, stockCount: '1.5' })).toMatch(/whole/);
  expect(buildMenuFormData(base).get('stock_count')).toBe('');
  expect(buildMenuFormData({ ...base, stockCount: '40', stockStart: '60' }).get('stock_start')).toBe('60');
});

test('GST: an item can use the restaurant rate, its own rate, or no GST at all', () => {
  expect(buildMenuFormData(base).get('tax_mode')).toBe('gst');
  expect(buildMenuFormData(base).get('tax_percent')).toBe('');
  expect(buildMenuFormData({ ...base, taxPercent: '18' }).get('tax_percent')).toBe('18');
  const none = buildMenuFormData({ ...base, taxMode: 'none', taxPercent: '18' });
  expect([none.get('tax_mode'), none.get('tax_percent')]).toEqual(['none', '']);
  expect(validateMenuForm({ ...base, taxPercent: '101' })).toMatch(/GST rate/);
});

test('weight and open price cannot be combined with each other or with portions', () => {
  expect(validateMenuForm({ ...base, soldBy: 'weight', openMax: '100' })).toMatch(/weight and have an open price/);
  const half = { name: 'Half', price: '60', factor: '0.5', available: true };
  expect(validateMenuForm({ ...base, soldBy: 'weight', variants: [half] })).toMatch(/Portions cannot/);
  expect(validateMenuForm({ ...base, openMax: '0' })).toMatch(/highest price/);
  const fd = buildMenuFormData({ ...base, soldBy: 'weight', unit: 'kg' });
  expect([fd.get('sold_by'), fd.get('unit'), fd.get('open_max')]).toEqual(['weight', 'kg', '']);
});

test('portions need a name, a price and a stock share, and become the server\'s input', () => {
  const half = { id: 4, name: ' Half ', price: '60', factor: '0.5', available: true };
  expect(validateMenuForm({ ...base, variants: [half, { ...half, id: undefined, name: 'half' }] })).toMatch(/both called/);
  expect(validateMenuForm({ ...base, variants: [{ ...half, name: '' }] })).toMatch(/needs a name/);
  expect(validateMenuForm({ ...base, variants: [{ ...half, price: '' }] })).toMatch(/price of "Half"/);
  expect(validateMenuForm({ ...base, variants: [{ ...half, factor: '0' }] })).toMatch(/stock share/);
  expect(validateMenuForm({ ...base, variants: [half] })).toBeNull();
  expect(variantInputs([half])).toEqual([{ id: 4, name: 'Half', price: 60, portion_factor: 0.5, available: true }]);
});

test('an item with sizes needs no price of its own: the cheapest size is stored as its price', () => {
  const sized = { ...base, price: '', variants: [{ name: 'Full', price: '180', factor: '1', available: true }, { name: 'Half', price: '100', factor: '0.5', available: true }] };
  expect(validateMenuForm(sized)).toBeNull();
  expect(buildMenuFormData(sized).get('price')).toBe('100');
});
test('an open-price item needs no price either; a weighed item still needs its price per kg', () => {
  const open = { ...base, price: '', openMax: '500' };
  expect(validateMenuForm(open)).toBeNull();
  expect(buildMenuFormData(open).get('price')).toBe('0');
  expect(validateMenuForm({ ...base, price: '', soldBy: 'weight' })).toMatch(/per kg or litre/);
  expect(validateMenuForm({ ...base, price: '90', soldBy: 'weight' })).toBeNull();
});
