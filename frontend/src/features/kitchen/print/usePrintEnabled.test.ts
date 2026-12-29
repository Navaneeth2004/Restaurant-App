import { act, renderHook } from '@testing-library/react';
import { usePrintEnabled } from './usePrintEnabled';

beforeEach(() => localStorage.clear());

test('switching printing on for one kitchen leaves the others off', () => {
  const { result: one } = renderHook(() => usePrintEnabled(1));
  const { result: two } = renderHook(() => usePrintEnabled(2));
  act(() => one.current[1]());
  expect(one.current[0]).toBe(true);
  expect(two.current[0]).toBe(false);
});

test('the choice is remembered on this device', () => {
  const { result, unmount } = renderHook(() => usePrintEnabled(null));
  act(() => result.current[1]());
  unmount();
  expect(renderHook(() => usePrintEnabled(null)).result.current[0]).toBe(true);
});

test('an old single on/off value from before is ignored, not mistaken for a kitchen', () => {
  localStorage.setItem('pos_kot_printing', 'true');
  expect(renderHook(() => usePrintEnabled(1)).result.current[0]).toBe(false);
});
