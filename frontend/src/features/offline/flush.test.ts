import { ApiError } from 'api/errors';
import { billPrinted, closeOrder, deliverOrder, submitOrder } from 'api/restaurant/orders.api';
import { enqueue, listQueue, removeItem, type QueueItem } from 'lib/offline/queue';
import { flushQueue, verdictOf } from './flush';

jest.mock('api/restaurant/orders.api');
const submit = jest.mocked(submitOrder);
const deliver = jest.mocked(deliverOrder);

const order = (id: string, createdAt: number, over: Partial<QueueItem> = {}): QueueItem => ({
  kind: 'order', id, tableId: 'T1', tableLabel: 'Table 1', createdAt, status: 'pending', attempts: 0, sessionId: 'S1', force: false,
  items: [{ menu_item_id: 1, name: 'Tea', price: 10, quantity: 1, note: '' }], ...over,
} as QueueItem);
const serve = (id: string, createdAt: number): QueueItem => ({ kind: 'serve', id, orderId: 'o9', tableLabel: 'Table 1', createdAt, status: 'pending', attempts: 0 });

const printed = jest.mocked(billPrinted);
const close = jest.mocked(closeOrder);

beforeEach(() => { submit.mockReset(); deliver.mockReset(); printed.mockReset(); close.mockReset(); });
afterEach(async () => { for (const i of await listQueue()) await removeItem(i.id); });

test('everything is sent oldest first and removed once sent', async () => {
  const seen: string[] = [];
  submit.mockImplementation(async (_t, _i, id) => { seen.push(String(id)); return {} as never; });
  deliver.mockImplementation(async () => { seen.push('serve'); return {} as never; });
  await enqueue(order('b', 20)); await enqueue(serve('c', 30)); await enqueue(order('a', 10));
  expect(await flushQueue()).toBe(3);
  expect(seen).toEqual(['a', 'b', 'serve']);
  expect(await listQueue()).toHaveLength(0);
});

test('each order goes out with its own id, what the waiter saw, and without the offline guard', async () => {
  submit.mockResolvedValue({} as never);
  await enqueue(order('a', 10));
  await flushQueue();
  expect(submit).toHaveBeenCalledWith('T1', expect.any(Array), 'a', expect.objectContaining({ expect: { session_id: 'S1', force: false }, queuedAt: 10 }));
});

test('no connection: it stops, keeps everything in order, and counts no attempt against it', async () => {
  submit.mockRejectedValue(new ApiError(0, 'Cannot reach the server'));
  await enqueue(order('a', 10)); await enqueue(order('b', 20));
  expect(await flushQueue()).toBe(0);
  expect(submit).toHaveBeenCalledTimes(1);
  const left = await listQueue();
  expect(left.map(i => [i.id, i.status, i.attempts])).toEqual([['a', 'pending', 0], ['b', 'pending', 0]]);
});

test('a refused order waits for a decision and does not hold back the next one', async () => {
  submit.mockRejectedValueOnce(new ApiError(409, 'Table 1 changed while you were offline.', 'table_changed')).mockResolvedValueOnce({} as never);
  await enqueue(order('a', 10)); await enqueue(order('b', 20));
  expect(await flushQueue()).toBe(1);
  const left = await listQueue();
  expect(left).toHaveLength(1);
  expect(left[0]).toMatchObject({ id: 'a', status: 'attention', reason: 'Table 1 changed while you were offline.' });
});

test('"send anyway" is sent with force on, and an attention entry is not retried by itself', async () => {
  submit.mockResolvedValue({} as never);
  await enqueue(order('a', 10, { status: 'attention', reason: 'x' }));
  expect(await flushQueue()).toBe(0);
  expect(submit).not.toHaveBeenCalled();
  await removeItem('a');
  await enqueue(order('a', 10, { force: true } as Partial<QueueItem>));
  await flushQueue();
  expect(submit).toHaveBeenCalledWith('T1', expect.any(Array), 'a', expect.objectContaining({ expect: { session_id: 'S1', force: true } }));
});

test('signed out: it stops and keeps the entry for when someone signs in', async () => {
  submit.mockRejectedValue(new ApiError(401, 'Sign in', 'staff_required'));
  await enqueue(order('a', 10));
  await flushQueue();
  expect((await listQueue())[0]).toMatchObject({ status: 'pending', attempts: 0 });
});

test('server trouble is retried a few times, then handed to the waiter', async () => {
  submit.mockRejectedValue(new ApiError(500, 'Something went wrong'));
  await enqueue(order('a', 10));
  for (let n = 0; n < 4; n += 1) await flushQueue();
  expect((await listQueue())[0]).toMatchObject({ status: 'pending', attempts: 4 });
  await flushQueue();
  expect((await listQueue())[0].status).toBe('attention');
});

test('two flushes at once never send the same entry twice', async () => {
  let release: () => void = () => undefined;
  submit.mockImplementation(() => new Promise(res => { release = () => res({} as never); }));
  await enqueue(order('a', 10));
  const first = flushQueue();
  expect(await flushQueue()).toBe(0);
  await new Promise(r => setTimeout(r, 0));
  release();
  expect(await first).toBe(1);
  expect(submit).toHaveBeenCalledTimes(1);
});

test('verdicts', () => {
  expect(verdictOf(new ApiError(0, 'x'))).toBe('retry');
  expect(verdictOf(new ApiError(503, 'x'))).toBe('retry');
  expect(verdictOf(new ApiError(429, 'x'))).toBe('retry');
  expect(verdictOf(new ApiError(401, 'x'))).toBe('sign-in');
  expect(verdictOf(new ApiError(409, 'x'))).toBe('attention');
  expect(verdictOf(new ApiError(404, 'x'))).toBe('attention');
  expect(verdictOf(new Error('boom'))).toBe('retry');
});

const print = (id: string, createdAt: number): QueueItem => ({ kind: 'print', id, orderId: 'o1', tableLabel: 'Table 1', createdAt, status: 'pending', attempts: 0, at: '2026-01-01T10:00:00.000Z' });
const pay = (id: string, createdAt: number): QueueItem => ({
  kind: 'close', id, orderId: 'o2', tableId: 'T1', tableLabel: 'Table 1', createdAt, status: 'pending', attempts: 0, orderIds: ['o1', 'o2'],
  payment: { payment_method: 'cash', amount_paid: 100 }, total: 95, paidAt: '2026-01-01T10:05:00.000Z',
});

test('a print is reported with the time it happened, before the payment that came after it', async () => {
  const seen: string[] = [];
  printed.mockImplementation(async () => { seen.push('print'); return { copy: 1, duplicate: false }; });
  close.mockImplementation(async () => { seen.push('close'); });
  await enqueue(pay('b', 20)); await enqueue(print('a', 10));
  expect(await flushQueue()).toBe(2);
  expect(seen).toEqual(['print', 'close']);
  expect(printed).toHaveBeenCalledWith('o1', '2026-01-01T10:00:00.000Z', 10);
});

test('a saved payment goes out with the rounds it was built from, the total the guest saw and when they paid', async () => {
  close.mockResolvedValue(undefined);
  await enqueue(pay('a', 10));
  await flushQueue();
  expect(close).toHaveBeenCalledWith('o2', expect.objectContaining({
    payment_method: 'cash', amount_paid: 100, order_ids: ['o1', 'o2'], expect_total: 95, offline_at: '2026-01-01T10:05:00.000Z',
  }), 10);
});

test('a payment for a bill that changed waits for a decision instead of closing at another total', async () => {
  close.mockRejectedValue(new ApiError(409, 'The bill is now 120.00, not the 95.00 the guest was shown.', 'total_changed'));
  await enqueue(pay('a', 10));
  expect(await flushQueue()).toBe(0);
  const left = await listQueue();
  expect(left[0].status).toBe('attention');
  expect(left[0].reason).toMatch(/not the 95/);
});
