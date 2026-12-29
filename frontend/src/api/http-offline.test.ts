import { request } from './http';
import { ApiError, OFFLINE_ERROR } from './errors';
import { isOnline, reportReachable } from 'lib/offline/connection';
import { clearReads, saveRead } from 'lib/offline/read-cache';

const down = () => { (global as unknown as { fetch: unknown }).fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch')); };
const up = (body: unknown) => {
  (global as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
};
const failure = async (p: Promise<unknown>): Promise<ApiError> => { try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; } throw new Error('expected a failure'); };

afterEach(async () => { reportReachable(); await clearReads(); jest.restoreAllMocks(); });

test('a read that cannot reach the server shows the last saved answer', async () => {
  up([{ id: 1 }]);
  expect(await request('/menu')).toEqual([{ id: 1 }]);
  await new Promise(r => setTimeout(r, 0));
  down();
  expect(await request('/menu')).toEqual([{ id: 1 }]);
  expect(isOnline()).toBe(false);
});

test('a read with nothing saved still fails', async () => {
  down();
  expect((await failure(request('/tables'))).isNetwork).toBe(true);
});

test('paths outside the safe list are never answered from the saved copy', async () => {
  await saveRead('/reports/summary', undefined, { secret: true });
  down();
  expect((await failure(request('/reports/summary'))).isNetwork).toBe(true);
});

test('a change made while offline fails at once with a clear message and sends nothing', async () => {
  down();
  await failure(request('/orders/1/cancel', { method: 'PATCH' }));
  const f = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  (global as unknown as { fetch: unknown }).fetch = f;
  const e = await failure(request('/orders/1/cancel', { method: 'PATCH' }));
  expect(e.message).toBe(OFFLINE_ERROR);
  expect(f).toHaveBeenCalledTimes(1); // only the quick "is the server there?" check, never the cancel itself
  expect(String(f.mock.calls[0][0])).toMatch(/\/health$/);
});

test('once the server answers again, changes go through', async () => {
  down();
  await failure(request('/orders', { method: 'POST', json: {} }));
  up({ ok: true });
  expect(await request('/orders', { method: 'POST', json: {} })).toEqual({ ok: true });
  expect(isOnline()).toBe(true);
});

test('the offline queue may bypass the guard so it can report its own failures', async () => {
  down();
  await failure(request('/orders', { method: 'POST', json: {} }));
  const f = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  (global as unknown as { fetch: unknown }).fetch = f;
  await failure(request('/orders', { method: 'POST', json: {}, skipOfflineGuard: true }));
  expect(String(f.mock.calls[0][0])).toMatch(/\/orders$/);
});
