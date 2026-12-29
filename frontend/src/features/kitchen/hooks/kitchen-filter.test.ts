import type { Kitchen } from 'types/restaurant/kitchens';
import type { Order, OrderItem } from 'types/restaurant/orders';
import { additionsForKitchen, cancellationsForKitchen, mainKitchenId, ordersForKitchen } from './kitchen-filter';

const kitchens: Kitchen[] = [{ id: 1, name: 'Food', is_main: 1, kot_enabled: 1, kot_off: '' }, { id: 2, name: 'Ice cream', is_main: 0, kot_enabled: 1, kot_off: '' }];
const item = (id: number, kitchen_id?: number | null, ready_at?: string | null): OrderItem =>
  ({ id, menu_item_id: id, name: `i${id}`, price: 1, quantity: 1, note: '', kitchen_id, ready_at });
const order = (id: string, items: OrderItem[]): Order =>
  ({ id, table_id: 'T1', status: 'active', created_at: '2026-01-01T10:00:00Z', delivered_at: null, total: 1, items });

test('the main kitchen is the one tagged main', () => {
  expect(mainKitchenId(kitchens)).toBe(1);
  expect(mainKitchenId([])).toBeNull();
});

test('an item without a kitchen belongs to the main kitchen, never to the others', () => {
  const orders = [order('a', [item(1, null), item(2, 2)])];
  expect(ordersForKitchen(orders, 1, 1)[0].items.map(i => i.id)).toEqual([1]);
  expect(ordersForKitchen(orders, 2, 1)[0].items.map(i => i.id)).toEqual([2]);
});

test('a kitchen does not see items it already marked ready, and rounds with nothing left disappear', () => {
  const orders = [order('a', [item(1, 1, '2026-01-01T10:05:00Z'), item(2, 2)]), order('b', [item(3, 1)])];
  expect(ordersForKitchen(orders, 1, 1).map(o => o.id)).toEqual(['b']);
  expect(ordersForKitchen(orders, 2, 1).map(o => o.id)).toEqual(['a']);
});

test('addition and cancellation notices are narrowed the same way', () => {
  const adds = [{ id: 'x', orderId: 'a', tableId: 'T1', additions: [item(1, null), item(2, 2)], createdAt: '' }];
  expect(additionsForKitchen(adds, 2, 1)[0].additions.map(i => i.id)).toEqual([2]);
  expect(additionsForKitchen(adds, 3, 1)).toEqual([]);
  const cancels = [{ id: 'c', orderId: 'a', tableId: 'T1', type: 'item' as const, items: [item(1, 2)], createdAt: '' }];
  expect(cancellationsForKitchen(cancels, 1, 1)).toEqual([]);
  expect(cancellationsForKitchen(cancels, 2, 1)).toHaveLength(1);
});
