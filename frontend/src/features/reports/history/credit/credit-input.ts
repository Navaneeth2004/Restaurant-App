import { round2 } from 'lib/format/money';
import type { CreditableItem, CreditNoteInput, RefundMethod } from 'types/credit/credit-notes';

export const REFUND_METHODS: ReadonlyArray<{ value: RefundMethod; label: string }> = [
  { value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'card', label: 'Card' }, { value: 'cheque', label: 'Cheque' },
];

/** How many of an item can be added with one tap: whole dishes by one, weighed items by a tenth. */
export const stepOf = (i: CreditableItem): number => (i.unit ? 0.1 : 1);

export const clampQty = (i: CreditableItem, q: number): number => round2(Math.min(i.left, Math.max(0, q)));

/** The items chosen so far (quantity above zero). */
export const chosen = (items: ReadonlyArray<CreditableItem>, qty: Readonly<Record<number, number>>): CreditNoteInput['items'] =>
  items.filter(i => (qty[i.id] ?? 0) > 0).map(i => ({ item_id: i.id, quantity: qty[i.id] }));

/** The items' price before tax and any discount: only a guide, the server works out the real credit. */
export const guide = (items: ReadonlyArray<CreditableItem>, qty: Readonly<Record<number, number>>): number =>
  round2(items.reduce((s, i) => s + i.price * (qty[i.id] ?? 0), 0));
