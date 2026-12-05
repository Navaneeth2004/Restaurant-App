import type { Kitchen } from 'types/restaurant/kitchens';
import type { Order, OrderItem } from 'types/restaurant/orders';
import type { Addition, Cancellation } from './kitchen-state';

export const mainKitchenId = (kitchens: ReadonlyArray<Kitchen>): number | null => kitchens.find(k => k.is_main === 1)?.id ?? null;

/** An item belongs to its own kitchen; an item without one belongs to the main kitchen. */
const own = (items: ReadonlyArray<OrderItem>, kitchenId: number, mainId: number | null): OrderItem[] =>
  items.filter(i => (i.kitchen_id ?? mainId) === kitchenId);

/** The rounds a kitchen still has work in, narrowed to its own items that are not ready yet. */
export function ordersForKitchen(orders: ReadonlyArray<Order>, kitchenId: number, mainId: number | null): Order[] {
  return orders.flatMap((o) => {
    const items = own(o.items, kitchenId, mainId).filter(i => !i.ready_at);
    return items.length > 0 ? [{ ...o, items }] : [];
  });
}

export const additionsForKitchen = (list: ReadonlyArray<Addition>, kitchenId: number, mainId: number | null): Addition[] =>
  list.flatMap((a) => { const additions = own(a.additions, kitchenId, mainId); return additions.length > 0 ? [{ ...a, additions }] : []; });

export const cancellationsForKitchen = (list: ReadonlyArray<Cancellation>, kitchenId: number, mainId: number | null): Cancellation[] =>
  list.flatMap((c) => { const items = own(c.items, kitchenId, mainId); return items.length > 0 ? [{ ...c, items }] : []; });
