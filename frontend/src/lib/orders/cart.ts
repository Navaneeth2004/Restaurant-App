import type { NewOrderItem } from 'types/restaurant/orders';
import { sameDish } from 'lib/orders/items/item-options';

export type CartLine = NewOrderItem;
interface Addable { id: number; name: string; price: number }

/** Adds one unit. A plain (note-less) line of the same item is incremented; otherwise a new line is appended. */
export function addToCart(lines: ReadonlyArray<CartLine>, item: Addable): CartLine[] {
  const i = lines.findIndex(l => l.menu_item_id === item.id && !l.note && !l.kitchen_id && !l.hold && !l.variant_id && !l.addon_ids?.length && !l.unit);
  if (i !== -1) return lines.map((l, idx) => (idx === i ? { ...l, quantity: l.quantity + 1 } : l));
  return [...lines, { menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, note: '' }];
}

/** What one tap on + / − changes on a weighed line. */
export const WEIGHT_STEP = 0.25;

/** Adds a line chosen in the picker (a portion, add-ons, a weight, a typed price). The same dish with no note is added to its line. */
export function addLine(lines: ReadonlyArray<CartLine>, line: CartLine): CartLine[] {
  const i = lines.findIndex(l => sameDish(l, line) && !l.note && !l.kitchen_id && !l.hold);
  if (i === -1) return [...lines, line];
  return lines.map((l, idx) => (idx === i ? { ...l, quantity: Math.round((l.quantity + line.quantity) * 1000) / 1000 } : l));
}

/** Changes a line's quantity (a weighed line moves by WEIGHT_STEP); a line that reaches 0 is removed. */
export function changeQty(lines: ReadonlyArray<CartLine>, index: number, delta: number): CartLine[] {
  return lines
    .map((l, idx) => (idx === index ? { ...l, quantity: Math.round((l.quantity + (l.unit ? delta * WEIGHT_STEP : delta)) * 1000) / 1000 } : l))
    .filter(l => l.quantity > 0);
}

/** Sends one line to a kitchen other than the menu's (null = back to the menu's kitchen). Such a line stays separate from the plain one. */
export const setKitchen = (lines: ReadonlyArray<CartLine>, index: number, kitchenId: number | null): CartLine[] =>
  lines.map((l, idx) => (idx === index ? { ...l, kitchen_id: kitchenId } : l));

/** Holds a line (the kitchen waits for the waiter to fire it) or takes the hold off. A held line stays apart from the plain one. */
export const setHold = (lines: ReadonlyArray<CartLine>, index: number, hold: boolean): CartLine[] =>
  lines.map((l, idx) => (idx === index ? { ...l, hold } : l));

export const setNote = (lines: ReadonlyArray<CartLine>, index: number, note: string): CartLine[] =>
  lines.map((l, idx) => (idx === index ? { ...l, note } : l));

/** Removes one unit of an item: prefers its plain line, otherwise the most recently added line. */
export function decreaseItem(lines: ReadonlyArray<CartLine>, menuItemId: number): CartLine[] {
  let idx = lines.findIndex(l => l.menu_item_id === menuItemId && !l.note);
  if (idx === -1) {
    for (let i = lines.length - 1; i >= 0; i--) if (lines[i].menu_item_id === menuItemId) { idx = i; break; }
  }
  return idx === -1 ? [...lines] : changeQty(lines, idx, -1);
}

export const itemQuantity = (lines: ReadonlyArray<CartLine>, menuItemId: number): number =>
  lines.filter(l => l.menu_item_id === menuItemId).reduce((s, l) => s + l.quantity, 0);

/** How much of an item's counted stock the cart uses: a half portion uses half. */
export const stockUse = (lines: ReadonlyArray<CartLine>, menuItemId: number): number =>
  lines.filter(l => l.menu_item_id === menuItemId).reduce((s, l) => s + l.quantity * (l.portion_factor ?? 1), 0);
