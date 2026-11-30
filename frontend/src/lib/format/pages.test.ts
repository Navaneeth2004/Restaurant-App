import { pageItems } from './pages';

test('one page, and a few pages, are all shown', () => {
  expect(pageItems(0, 1)).toEqual([0]);
  expect(pageItems(2, 5)).toEqual([0, 1, 2, 3, 4]);
});
test('long lists keep the ends and the neighbours, with gaps between', () => {
  expect(pageItems(0, 12)).toEqual([0, 1, null, 11]);
  expect(pageItems(5, 12)).toEqual([0, null, 4, 5, 6, null, 11]);
  expect(pageItems(11, 12)).toEqual([0, null, 10, 11]);
});
test('a gap of exactly one page shows that page', () => {
  expect(pageItems(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
});
