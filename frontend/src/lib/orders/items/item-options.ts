import { round2 } from 'lib/format/money';
import type { AddonGroup, MenuAddon, MenuItem, MenuVariant } from 'types/restaurant/catalog';
import type { NewOrderItem } from 'types/restaurant/orders';

export const isWeighed = (item: MenuItem): boolean => item.sold_by === 'weight';
export const isOpenPrice = (item: MenuItem): boolean => item.open_max !== null && item.open_max !== undefined;
export const offeredVariants = (item: MenuItem): MenuVariant[] => (item.variants ?? []).filter(v => !!v.available);
export const offeredGroups = (item: MenuItem): AddonGroup[] =>
  (item.addon_groups ?? []).map(g => ({ ...g, addons: g.addons.filter(a => !!a.available) })).filter(g => g.addons.length > 0);

/** True when the waiter has to choose something before the item can be added (a portion, an add-on, a weight or a price). */
export const needsChoice = (item: MenuItem): boolean =>
  isWeighed(item) || isOpenPrice(item) || offeredVariants(item).length > 0 || offeredGroups(item).length > 0;

/** What one unit costs: the portion's price (or the item's) plus the add-ons. An open item costs what was typed. */
export function unitPrice(item: MenuItem, variant: MenuVariant | null, addons: ReadonlyArray<MenuAddon>, typed: number): number {
  if (isOpenPrice(item)) return round2(typed);
  return round2((variant ? variant.price : item.price) + addons.reduce((s, a) => s + a.price, 0));
}

/** Which required groups still have no choice. Empty = the selection is complete. */
export const missingGroups = (item: MenuItem, chosen: ReadonlyArray<number>): string[] =>
  offeredGroups(item).filter(g => g.required && !g.addons.some(a => chosen.includes(a.id))).map(g => g.name);

/** The cart line for a selection. The server works the price out again and refuses a line whose price differs. */
export function lineFor(item: MenuItem, sel: { variant: MenuVariant | null; addonIds: ReadonlyArray<number>; quantity: number; typedPrice: number }): NewOrderItem {
  const addons = offeredGroups(item).flatMap(g => g.addons).filter(a => sel.addonIds.includes(a.id));
  return {
    menu_item_id: item.id, name: sel.variant ? `${item.name} (${sel.variant.name})` : item.name,
    price: unitPrice(item, sel.variant, addons, sel.typedPrice), quantity: sel.quantity, note: '',
    variant_id: sel.variant ? sel.variant.id : null, addon_ids: addons.map(a => a.id), addon_names: addons.map(a => a.name),
    unit: isWeighed(item) ? (item.unit || 'kg') : null, portion_factor: sel.variant ? sel.variant.portion_factor : 1,
  };
}

const sameIds = (a: ReadonlyArray<number> = [], b: ReadonlyArray<number> = []): boolean =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** True when two cart lines are the same dish (same portion, add-ons and price) and may be added together. */
export const sameDish = (a: NewOrderItem, b: NewOrderItem): boolean =>
  a.menu_item_id === b.menu_item_id && (a.variant_id ?? null) === (b.variant_id ?? null) && sameIds(a.addon_ids, b.addon_ids) && a.price === b.price;

/** A quantity as shown: whole numbers as they are, a weight with up to 3 decimals and its unit. */
export function showQuantity(quantity: number, unit?: string | null): string {
  const text = Number.isInteger(quantity) ? String(quantity) : String(Math.round(quantity * 1000) / 1000);
  return unit ? `${text} ${unit}` : text;
}
