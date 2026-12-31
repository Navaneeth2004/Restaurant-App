import type { Kitchen } from 'types/restaurant/kitchens';
import type { Order, OrderItem } from 'types/restaurant/orders';
import { passTables } from './pass-tables';

const kitchens: Kitchen[] = [
  { id: 1, name: 'Main', is_main: 1, kot_enabled: 1, kot_off: '' },
  { id: 2, name: 'Tandoor', is_main: 0, kot_enabled: 1, kot_off: '' },
];
const item = (id: number, name: string, extra: Partial<OrderItem> = {}): OrderItem =>
  ({ id, menu_item_id: id, name, price: 100, quantity: 1, note: '', kitchen_id: null, ready_at: null, ...extra });
const order = (id: string, table: string, items: OrderItem[], at = '2026-01-01T10:00:00Z'): Order =>
  ({ id, table_id: table, status: 'active', created_at: at, items } as Order);

describe('passTables', () => {
  it('says which kitchen makes each dish and whether it is ready', () => {
    const [t] = passTables([order('o1', 'T1', [item(1, 'Soup'), item(2, 'Naan', { kitchen_id: 2, ready_at: 'x' })])], kitchens);
    expect(t.lines.map(l => [l.kitchen, l.status])).toEqual([['Main', 'cooking'], ['Tandoor', 'ready']]);
    expect(t.state).toBe('almost');
  });

  it('puts a table with everything ready first, then one dish short, then the rest by waiting time', () => {
    const tables = passTables([
      order('a', 'T1', [item(1, 'A'), item(2, 'B')], '2026-01-01T10:00:00Z'),
      order('b', 'T2', [item(3, 'C', { ready_at: 'x' }), item(4, 'D')], '2026-01-01T10:05:00Z'),
      order('c', 'T3', [item(5, 'E', { ready_at: 'x' })], '2026-01-01T10:09:00Z'),
    ], kitchens);
    expect(tables.map(t => [t.tableId, t.state])).toEqual([['T3', 'all-ready'], ['T2', 'almost'], ['T1', 'cooking']]);
  });

  it('keeps held dishes out of the count of what is cooking', () => {
    const [t] = passTables([order('o', 'T1', [item(1, 'Starter', { ready_at: 'x' }), item(2, 'Main', { held: 1 })])], kitchens);
    expect([t.cooking, t.ready, t.held, t.state]).toEqual([0, 1, 1, 'all-ready']);
  });

  it('joins the rounds of one table and ignores finished rounds', () => {
    const done = { ...order('d', 'T1', [item(9, 'Old')]), status: 'delivered' } as Order;
    const tables = passTables([order('a', 'T1', [item(1, 'A')]), order('b', 'T1', [item(2, 'B')]), done], kitchens);
    expect(tables).toHaveLength(1);
    expect(tables[0].lines).toHaveLength(2);
  });
});
