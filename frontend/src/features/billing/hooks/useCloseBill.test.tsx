import { act, renderHook } from '@testing-library/react';
import { ApiError } from 'api/errors';
import { closeOrder } from 'api/restaurant/orders.api';
import { enqueue, listQueue, removeItem } from 'lib/offline/queue';
import type { Order } from 'types/restaurant/orders';
import { useCloseBill } from './useCloseBill';

jest.mock('api/restaurant/orders.api');
const mockToast = jest.fn();
jest.mock('state/toast/useToast', () => ({ useToast: () => mockToast }));

const orders: Order[] = [{ id: 'o1', table_id: 'T1', status: 'delivered', created_at: 'x', delivered_at: null, total: 95, items: [] }];
const where = { tableId: 'T1', tableLabel: 'Table 1' };
const offline = new ApiError(0, 'No connection');

afterEach(async () => { for (const i of await listQueue()) await removeItem(i.id); });

test('online it closes the visit and tells the screen', async () => {
  jest.mocked(closeOrder).mockResolvedValue(undefined);
  const onClosed = jest.fn(); const onQueued = jest.fn();
  const { result } = renderHook(() => useCloseBill(orders, where, onClosed, onQueued));
  await act(async () => { await result.current.close({ payment_method: 'cash' }, 95); });
  expect(onClosed).toHaveBeenCalledTimes(1);
  expect(onQueued).not.toHaveBeenCalled();
});

test('with no connection the payment is saved on the phone with the total the guest saw', async () => {
  jest.mocked(closeOrder).mockRejectedValue(offline);
  const onClosed = jest.fn(); const onQueued = jest.fn();
  const { result } = renderHook(() => useCloseBill(orders, where, onClosed, onQueued));
  await act(async () => { await result.current.close({ payment_method: 'cash', amount_paid: 100 }, 95); });
  const saved = await listQueue();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toEqual(expect.objectContaining({ kind: 'close', orderId: 'o1', total: 95, orderIds: ['o1'] }));
  expect(onQueued).toHaveBeenCalledTimes(1);
  expect(onClosed).not.toHaveBeenCalled();
});

test('the same payment is not saved twice', async () => {
  jest.mocked(closeOrder).mockRejectedValue(offline);
  const onQueued = jest.fn();
  const { result } = renderHook(() => useCloseBill(orders, where, jest.fn(), onQueued));
  await act(async () => { await result.current.close({ payment_method: 'cash' }, 95); });
  await act(async () => { await result.current.close({ payment_method: 'cash' }, 95); });
  expect(await listQueue()).toHaveLength(1);
  expect(onQueued).toHaveBeenCalledTimes(1);
});

test('items still waiting to be sent block a saved payment: they are not on the bill', async () => {
  jest.mocked(closeOrder).mockRejectedValue(offline);
  await enqueue({ kind: 'order', id: 'q1', tableId: 'T1', tableLabel: 'Table 1', createdAt: 1, status: 'pending', attempts: 0, sessionId: null, force: false, items: [] });
  const onQueued = jest.fn();
  const { result } = renderHook(() => useCloseBill(orders, where, jest.fn(), onQueued));
  await act(async () => { await result.current.close({ payment_method: 'cash' }, 95); });
  expect(onQueued).not.toHaveBeenCalled();
  expect((await listQueue()).filter(i => i.kind === 'close')).toHaveLength(0);
  expect(mockToast).toHaveBeenCalledWith(expect.stringMatching(/still waiting to be sent/), 'error');
});

test('a refusal from the server is shown and nothing is saved', async () => {
  jest.mocked(closeOrder).mockRejectedValue(new ApiError(409, 'This table changed', 'order_changed'));
  const onQueued = jest.fn();
  const { result } = renderHook(() => useCloseBill(orders, where, jest.fn(), onQueued));
  await act(async () => { await result.current.close({ payment_method: 'cash' }, 95); });
  expect(onQueued).not.toHaveBeenCalled();
  expect(await listQueue()).toHaveLength(0);
});
