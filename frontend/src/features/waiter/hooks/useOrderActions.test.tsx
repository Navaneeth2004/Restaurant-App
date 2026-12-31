import { act, renderHook } from '@testing-library/react';
import { ApiError } from 'api/errors';
import { deliverOrder, listTableOrders, submitOrder } from 'api/restaurant/orders.api';
import { listQueue, removeItem } from 'lib/offline/queue';
import type { Table } from 'types/restaurant/tables';
import { useOrderActions } from './useOrderActions';

jest.mock('api/restaurant/orders.api');
const submit = jest.mocked(submitOrder);
const deliver = jest.mocked(deliverOrder);
const list = jest.mocked(listTableOrders);

const table = { id: 'T4', label: 'Table 4', status: 'occupied' } as Table;
const cart = [{ menu_item_id: 1, name: 'Tea', price: 10, quantity: 2, note: '' }] as never;

function setup(sessionId: string | null = 'S1') {
  const args = { table, cart, hasActiveRound: false, clearCart: jest.fn(), refresh: jest.fn(), ask: jest.fn(), onSent: jest.fn(), sessionId };
  const { result } = renderHook(() => useOrderActions(args));
  return { args, hook: { result } };
}

beforeEach(() => { submit.mockReset(); deliver.mockReset(); list.mockReset(); });
afterEach(async () => { for (const i of await listQueue()) await removeItem(i.id); });

test('online: the order is sent and nothing is saved on the phone', async () => {
  submit.mockResolvedValue({} as never);
  const { args, hook } = setup();
  await act(async () => { await hook.result.current.sendToKitchen(); });
  expect(args.clearCart).toHaveBeenCalled();
  expect(await listQueue()).toHaveLength(0);
});

test('offline: the order is saved with its request id and what the waiter saw, and the cart is cleared', async () => {
  submit.mockRejectedValue(new ApiError(0, 'Cannot reach the server'));
  const { args, hook } = setup('S1');
  await act(async () => { await hook.result.current.sendToKitchen(); });
  const [saved] = await listQueue();
  expect(saved).toMatchObject({ kind: 'order', tableId: 'T4', tableLabel: 'Table 4', sessionId: 'S1', status: 'pending', force: false });
  expect(saved.id).toBe(submit.mock.calls[0][2]); // the same id the first attempt used: a retry can never double it
  expect(args.clearCart).toHaveBeenCalled();
  expect(args.onSent).toHaveBeenCalled();
});

test('a refusal from the server is shown and nothing is saved', async () => {
  submit.mockRejectedValue(new ApiError(400, 'Only 1 left'));
  const { args, hook } = setup();
  await act(async () => { await hook.result.current.sendToKitchen(); });
  expect(await listQueue()).toHaveLength(0);
  expect(args.clearCart).not.toHaveBeenCalled();
});

test('offline: marking a round served is saved and sent later', async () => {
  deliver.mockRejectedValue(new ApiError(0, 'Cannot reach the server'));
  const { hook } = setup();
  await act(async () => { await hook.result.current.markServed('o7'); });
  expect(await listQueue()).toMatchObject([{ kind: 'serve', orderId: 'o7', tableLabel: 'Table 4' }]);
});

test('offline: a bill can be prepared while a round is still active, and the served mark is saved to go first', async () => {
  const active = { id: 'o8', table_id: 'T4', status: 'active', created_at: 'x', delivered_at: null, total: 20, items: [] };
  list.mockResolvedValue([active] as never);
  deliver.mockRejectedValue(new ApiError(0, 'Cannot reach the server'));
  const args = { table, cart: [], hasActiveRound: true, clearCart: jest.fn(), refresh: jest.fn(), ask: jest.fn(), onSent: jest.fn(), sessionId: 'S1' };
  const { result } = renderHook(() => useOrderActions(args));
  let orders: unknown = null;
  await act(async () => { orders = await result.current.prepareBill(); });
  expect(orders).toEqual([active]);
  expect(await listQueue()).toMatchObject([{ kind: 'serve', orderId: 'o8', tableLabel: 'Table 4' }]);
});
