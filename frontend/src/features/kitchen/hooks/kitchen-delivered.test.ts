import { initialKitchen, kitchenReducer, KitchenState } from './kitchen-state';
import type { Order, OrderItem } from 'types/restaurant/orders';

const item = (id: number): OrderItem => ({ id, menu_item_id: id, name: 'Wings', price: 5, quantity: 1, note: '' });
const order = (id: string, status: Order['status'], items: OrderItem[] = [item(1)]): Order => ({
  id, table_id: '1', status, created_at: '2026-01-01T10:00:00Z', delivered_at: status === 'active' ? null : '2026-01-01T10:20:00Z', total: 5, items,
});
const cancel = { id: 'c1', orderId: 'a', tableId: '1', type: 'item' as const, items: [item(1)], createdAt: '' };

test('an update of a delivered round does not bring it back to the kitchen', () => {
  const s = kitchenReducer(initialKitchen, { type: 'order', order: order('a', 'delivered') });
  expect(s.orders).toEqual([]);
});

test('an update that says a round is no longer active removes it', () => {
  const base: KitchenState = { orders: [order('a', 'active')], additions: [], cancellations: [] };
  expect(kitchenReducer(base, { type: 'order', order: order('a', 'delivered') }).orders).toEqual([]);
});

test('cancelling an item of a delivered round leaves the kitchen screen empty', () => {
  const s = kitchenReducer(initialKitchen, { type: 'item-cancelled', cancellation: cancel, updatedOrder: order('a', 'delivered', [item(2)]) });
  expect(s.orders).toEqual([]);
});

test('cancelling an item of a round still in the kitchen keeps it, updated', () => {
  const base: KitchenState = { orders: [order('a', 'active', [item(1), item(2)])], additions: [], cancellations: [] };
  const s = kitchenReducer(base, { type: 'item-cancelled', cancellation: cancel, updatedOrder: order('a', 'active', [item(2)]) });
  expect(s.orders[0].items).toHaveLength(1);
});
