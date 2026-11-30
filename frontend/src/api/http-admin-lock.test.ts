import { request } from './http';
import { ApiError, errorMessage } from './errors';
import { WINDOW_EVENTS } from 'config/events';

const listen = (name: string) => { const spy = jest.fn(); window.addEventListener(name, spy); return { spy, off: () => window.removeEventListener(name, spy) }; };

test('a request the admin lock refuses asks for the PIN and never logs anyone out', async () => {
  (global as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
    ok: false, status: 403, json: async () => ({ error: 'Enter the admin PIN to continue.', code: 'admin_pin_required' }),
  });
  const pin = listen(WINDOW_EVENTS.adminPinRequired);
  const lost = listen(WINDOW_EVENTS.deviceLost);
  const staff = listen(WINDOW_EVENTS.staffRequired);
  await request('/export/gst/gstr3b').catch(() => undefined);
  expect(pin.spy).toHaveBeenCalledTimes(1);
  expect(lost.spy).not.toHaveBeenCalled();
  expect(staff.spy).not.toHaveBeenCalled();
  pin.off(); lost.off(); staff.off();
});

test('a server that never answers ends with a clear message instead of an endless spinner', async () => {
  jest.useFakeTimers();
  (global as unknown as { fetch: unknown }).fetch = jest.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  }));
  const pending = request('/auth/owner/register', { method: 'POST', json: {} }).catch((e: unknown) => e);
  jest.advanceTimersByTime(31_000);
  const err = await pending;
  expect(err).toBeInstanceOf(ApiError);
  expect(errorMessage(err)).toMatch(/too long/);
  jest.useRealTimers();
});
