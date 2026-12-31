import type { BillQuote, Order, OrderType } from 'types/restaurant/orders';
import { idbGet, idbPut } from 'lib/offline/idb';

/**
 * The bill as the server last worked it out, kept so a bill that was already opened can still be paid if the connection drops.
 * A saved bill belongs to exact rounds, items and quantities: it is only used when they are all the same, so it never shows a total for other food.
 */
const MAX_AGE_MS = 86_400_000;
interface Entry { at: number; quote: BillQuote }

export const billSignature = (orders: ReadonlyArray<Order>, orderType: OrderType): string =>
  `quote:${orderType}:${orders.map(o => `${o.id}[${o.items.map(i => `${i.id ?? i.menu_item_id}x${i.quantity}@${i.price}`).join(',')}]`).join('|')}`;

export async function saveQuote(signature: string, quote: BillQuote): Promise<void> {
  try { await idbPut('cache', signature, { at: Date.now(), quote } satisfies Entry); } catch { /* a convenience: never break the bill */ }
}

export async function loadQuote(signature: string): Promise<BillQuote | undefined> {
  try {
    const e = await idbGet<Entry>('cache', signature);
    return e && Date.now() - e.at < MAX_AGE_MS ? e.quote : undefined;
  } catch { return undefined; }
}
