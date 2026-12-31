import { act, renderHook } from '@testing-library/react';
import { useBillPrint } from './useBillPrint';

test('the page is marked while printing and cleaned up afterwards', () => {
  const { unmount } = renderHook(() => useBillPrint());
  act(() => { window.dispatchEvent(new Event('beforeprint')); });
  expect(document.documentElement).toHaveClass('bill-printing');
  act(() => { window.dispatchEvent(new Event('afterprint')); });
  expect(document.documentElement).not.toHaveClass('bill-printing');
  act(() => { window.dispatchEvent(new Event('beforeprint')); });
  unmount();
  expect(document.documentElement).not.toHaveClass('bill-printing');
});

test('the print function prints once the fonts are ready', async () => {
  const print = jest.spyOn(window, 'print').mockImplementation(() => undefined);
  const { result } = renderHook(() => useBillPrint());
  await act(async () => { result.current(); });
  expect(print).toHaveBeenCalledTimes(1);
  print.mockRestore();
});
