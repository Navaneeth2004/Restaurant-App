import { isDarkFill } from './bill-tone';

test('an accent band or dark fill prints as black, a pale fill or no fill as plain paper', () => {
  expect(isDarkFill('#f97316')).toBe(true);
  expect(isDarkFill('#111827')).toBe(true);
  expect(isDarkFill('#fde68a')).toBe(false);
  expect(isDarkFill('#ffffff')).toBe(false);
  expect(isDarkFill('')).toBe(false);
});
