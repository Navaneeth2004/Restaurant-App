import { useMemo, useState } from 'react';
import { isOpenPrice, isWeighed, lineFor, missingGroups, offeredGroups, offeredVariants, unitPrice } from 'lib/orders/items/item-options';
import type { MenuItem } from 'types/restaurant/catalog';
import type { NewOrderItem } from 'types/restaurant/orders';

const MAX_QTY = 99;

/** What the waiter has chosen for one item so far, and whether it is complete. */
export function useItemPicker(item: MenuItem) {
  const variants = offeredVariants(item);
  const groups = offeredGroups(item);
  const [variantId, setVariantId] = useState<number | null>(variants.length ? variants[0].id : null);
  const [addonIds, setAddonIds] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [weight, setWeight] = useState('');
  const [typed, setTyped] = useState('');

  const variant = variants.find(v => v.id === variantId) ?? null;
  const addons = useMemo(() => groups.flatMap(g => g.addons).filter(a => addonIds.includes(a.id)), [groups, addonIds]);
  const amount = isWeighed(item) ? Number.parseFloat(weight) : quantity;
  const price = Number.parseFloat(typed);
  const open = isOpenPrice(item);
  const missing = missingGroups(item, addonIds);
  const priceBad = open && !(price > 0 && price >= (item.open_min ?? 0) && price <= (item.open_max ?? 0));
  const amountBad = isWeighed(item) && !(amount > 0 && amount <= 999.999);
  const ready = missing.length === 0 && !priceBad && !amountBad;
  const each = unitPrice(item, variant, addons, price || 0);

  /** Picks an add-on; a group that allows only one choice swaps the old one for the new. */
  const toggleAddon = (groupId: number, id: number): void => {
    const group = groups.find(g => g.id === groupId);
    if (!group) return;
    const others = addonIds.filter(a => !group.addons.some(x => x.id === a));
    const same = addonIds.filter(a => group.addons.some(x => x.id === a));
    if (same.includes(id)) setAddonIds([...others, ...same.filter(a => a !== id)]);
    else setAddonIds([...others, ...(group.multiple ? same : []), id]);
  };

  const line = (): NewOrderItem => lineFor(item, { variant, addonIds, quantity: isWeighed(item) ? Math.round(amount * 1000) / 1000 : quantity, typedPrice: price });
  return {
    variants, groups, variantId, setVariantId, addonIds, toggleAddon, quantity, weight, setWeight, typed, setTyped,
    more: () => setQuantity(q => Math.min(MAX_QTY, q + 1)), less: () => setQuantity(q => Math.max(1, q - 1)),
    each, total: Math.round(each * (Number.isFinite(amount) ? amount : 0) * 100) / 100, ready, missing, open, line,
  };
}
