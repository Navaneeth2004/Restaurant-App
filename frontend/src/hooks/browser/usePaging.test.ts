import { act, renderHook } from '@testing-library/react';
import { usePaging } from './usePaging';

const items = Array.from({ length: 45 }, (_, i) => i);

test('a page is a slice and the page count rounds up', () => {
  const { result } = renderHook(() => usePaging(items, 20, ''));
  expect(result.current.pages).toBe(3);
  expect(result.current.slice).toHaveLength(20);
  act(() => result.current.setPage(2));
  expect(result.current.slice).toEqual([40, 41, 42, 43, 44]);
});

test('a new search goes back to page 1, and a page that disappeared falls back to the last one', () => {
  const { result, rerender } = renderHook(({ list, key }) => usePaging(list, 20, key), { initialProps: { list: items, key: 'a' } });
  act(() => result.current.setPage(2));
  rerender({ list: items.slice(0, 25), key: 'a' });
  expect(result.current.page).toBe(1);
  rerender({ list: items, key: 'b' });
  expect(result.current.page).toBe(0);
});

test('an empty list is one empty page', () => {
  const { result } = renderHook(() => usePaging([], 20, ''));
  expect(result.current.pages).toBe(1);
  expect(result.current.slice).toEqual([]);
});
