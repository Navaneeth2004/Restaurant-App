import { inEarlierMonth } from './late-month';

test('a sale from an earlier month is flagged, one from this month or none is not', () => {
  expect(inEarlierMonth('2026-11-28', '2026-12-03')).toBe(true);
  expect(inEarlierMonth('2025-12-31', '2026-01-02')).toBe(true);
  expect(inEarlierMonth('2026-12-01', '2026-12-03')).toBe(false);
  expect(inEarlierMonth('', '2026-12-03')).toBe(false);
});
