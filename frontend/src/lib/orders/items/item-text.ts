import { showQuantity } from './item-options';

/** The add-ons saved on an order line (its `addons_json`), as names. Unreadable data gives none. */
export function addonNames(line: { addons_json?: string | null }): string[] {
  if (!line.addons_json) return [];
  try {
    const list: unknown = JSON.parse(line.addons_json);
    return Array.isArray(list) ? list.flatMap(a => (typeof a === 'object' && a !== null && typeof Reflect.get(a, 'name') === 'string' ? [String(Reflect.get(a, 'name'))] : [])) : [];
  } catch { return []; }
}

/** "+ Egg, Cheese" or '' for a line with no add-ons. */
export const addonText = (line: { addons_json?: string | null }): string => {
  const names = addonNames(line);
  return names.length ? `+ ${names.join(', ')}` : '';
};

/** "2" for counted items, "1.25 kg" for a weighed one. */
export const qtyText = (line: { quantity: number; unit?: string | null }): string => showQuantity(line.quantity, line.unit);

/** The lead of a line: "2×" for counted items, "1.25 kg ·" for a weighed one. */
export const qtyLead = (line: { quantity: number; unit?: string | null }): string => (line.unit ? `${qtyText(line)} ·` : `${line.quantity}×`);
