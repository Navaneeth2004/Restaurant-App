import { ACCOUNT_METHOD } from 'config/payment';
import { round2 } from 'lib/format/money';
import type { OrderItem, SplitPartInput } from 'types/restaurant/orders';

export const MIN_GUESTS = 2;
export const MAX_GUESTS = 6;

/** One item line of the table with its server id (a split only works on lines the server knows). */
export interface SplitItem extends OrderItem { id: number }
/** How many of each item go to each guest: key `${itemId}:${guestIndex}`. */
export type Shares = Readonly<Record<string, number>>;

export const hasId = (i: OrderItem): i is SplitItem => typeof i.id === 'number';
export const keyOf = (itemId: number, guest: number): string => `${itemId}:${guest}`;
/** A counted item moves one at a time, a weighed one by a tenth. */
export const stepOf = (i: OrderItem): number => (i.unit ? 0.1 : 1);
const exact = (n: number): number => Math.round(n * 1000) / 1000;

export const given = (shares: Shares, item: SplitItem, guests: number): number =>
  exact(Array.from({ length: guests }, (_, g) => shares[keyOf(item.id, g)] ?? 0).reduce((s, q) => s + q, 0));
export const left = (shares: Shares, item: SplitItem, guests: number): number => exact(item.quantity - given(shares, item, guests));

/** Every item is shared out in full and every guest has something. */
export const complete = (items: ReadonlyArray<SplitItem>, shares: Shares, guests: number): boolean =>
  items.every(i => Math.abs(left(shares, i, guests)) < 0.0005) && Array.from({ length: guests }, (_, g) => guestItems(items, shares, g) > 0).every(Boolean);

const guestItems = (items: ReadonlyArray<SplitItem>, shares: Shares, guest: number): number => items.filter(i => (shares[keyOf(i.id, guest)] ?? 0) > 0).length;

/** What a guest's items come to before tax and any discount (only a guide: the server works out the bill). */
export const guestSubtotal = (items: ReadonlyArray<SplitItem>, shares: Shares, guest: number): number =>
  round2(items.reduce((s, i) => s + i.price * (shares[keyOf(i.id, guest)] ?? 0), 0));

/** Everything shared as evenly as the items allow: whole items go round the guests (the next item starts with the next guest), a weighed item is cut into equal parts. */
export function evenly(items: ReadonlyArray<SplitItem>, guests: number): Shares {
  const out: Record<string, number> = {};
  items.forEach((item, idx) => {
    if (item.unit) {
      const part = exact(item.quantity / guests);
      for (let g = 0; g < guests; g++) out[keyOf(item.id, g)] = g === guests - 1 ? exact(item.quantity - part * (guests - 1)) : part;
      return;
    }
    const base = Math.floor(item.quantity / guests);
    const extra = item.quantity - base * guests;
    for (let g = 0; g < guests; g++) out[keyOf(item.id, g)] = base;
    for (let j = 0; j < extra; j++) out[keyOf(item.id, (idx + j) % guests)] += 1;
  });
  return out;
}

const accountOf = (id: number | null | undefined): { customer_id?: number } => (id ? { customer_id: id } : {});

/** The request: one bill per guest with their items and how they pay. */
export function partsOf(items: ReadonlyArray<SplitItem>, shares: Shares, guests: number, methods: ReadonlyArray<string>, customerIds: ReadonlyArray<number | null> = []): SplitPartInput[] {
  return Array.from({ length: guests }, (_, g) => ({
    lines: items.filter(i => (shares[keyOf(i.id, g)] ?? 0) > 0).map(i => ({ item_id: i.id, quantity: shares[keyOf(i.id, g)] })),
    payment_method: methods[g] ?? 'cash',
    ...(methods[g] === ACCOUNT_METHOD.key ? accountOf(customerIds[g]) : {}),
  }));
}
