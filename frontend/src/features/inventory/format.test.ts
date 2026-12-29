import { decimal, qty } from './format';

test('typed amounts keep digits and one dot', () => {
  expect(decimal('4.5')).toBe('4.5');
  expect(decimal('1.2.3')).toBe('1.23');
  expect(decimal('abc')).toBe('');
});
test('an amount is shown with its unit', () => { expect(qty(14.5, 'kg')).toBe('14.5 kg'); });
