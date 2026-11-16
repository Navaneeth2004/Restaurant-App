import { buildHeatmap, changePct, hourLabel, splitItems } from './advanced';

test('change is a percentage, and null without an earlier period', () => {
  expect(changePct(150, 100)).toBe(50);
  expect(changePct(50, 100)).toBe(-50);
  expect(changePct(10, 0)).toBeNull();
});
test('hour labels', () => {
  expect(hourLabel(0)).toBe('12a');
  expect(hourLabel(9)).toBe('9a');
  expect(hourLabel(12)).toBe('12p');
  expect(hourLabel(20)).toBe('8p');
});
test('the heatmap covers first to last busy hour, Monday first, and finds the peak', () => {
  const h = buildHeatmap([{ weekday: 0, hour: 20, visits: 2 }, { weekday: 1, hour: 18, visits: 5 }, { weekday: 1, hour: 18, visits: 1 }]);
  expect(h?.hours).toEqual([18, 19, 20]);
  expect(h?.rows[0]).toEqual({ weekday: 1, values: [6, 0, 0] });
  expect(h?.rows[6]).toEqual({ weekday: 0, values: [0, 0, 2] });
  expect(h?.peak).toEqual({ weekday: 1, hour: 18, visits: 5 });
  expect(buildHeatmap([])).toBeNull();
});
test('top sellers and the slowest of the rest', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ name: `i${i}`, qty: 1, revenue: 100 - i, share: 1 }));
  const s = splitItems(rows);
  expect(s.top.map(r => r.name)).toEqual(['i0', 'i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7']);
  expect(s.slow.map(r => r.name)).toEqual(['i11', 'i10', 'i9', 'i8']);
});
