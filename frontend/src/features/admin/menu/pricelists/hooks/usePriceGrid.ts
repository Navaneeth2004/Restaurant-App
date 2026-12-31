import { useCallback, useMemo, useState } from 'react';
import { listedAddonPrices, listedPrices, saveListedAddonPrices, saveListedPrices } from 'api/restaurant/pricelists.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { parseNumber } from 'lib/input/input';
import type { AddonPriceChange, PriceChange } from 'types/restaurant/pricelists';

export const keyOf = (itemId: number, variantId: number): string => `${itemId}:${variantId}`;
/** An add-on's price is kept under its own key, apart from the items and portions. */
export const addonKeyOf = (addonId: number): string => `a${addonId}`;

const priceOf = (text: string): number | null => (text.trim() === '' ? null : parseNumber(text));

/** The prices one list changes, as text the admin edits (empty = the normal price). Only what was edited is saved. */
export function usePriceGrid(listId: number, onSaved: () => void) {
  const saved = useAsync(useCallback((s: AbortSignal) => Promise.all([listedPrices(listId, s), listedAddonPrices(listId, s)]), [listId]));
  const [draft, setDraft] = useState<Record<string, string>>({});
  const { busy, run } = useToastAction();
  const base = useMemo(() => {
    const [items, addons] = saved.data ?? [[], []];
    return new Map<string, string>([...items.map((p): [string, string] => [keyOf(p.menu_item_id, p.variant_id), String(p.price)]), ...addons.map((p): [string, string] => [addonKeyOf(p.addon_id), String(p.price)])]);
  }, [saved.data]);

  const valueOf = (key: string): string => draft[key] ?? base.get(key) ?? '';
  const edited = Object.entries(draft).filter(([key, text]) => text.trim() !== (base.get(key) ?? ''));
  const changes: PriceChange[] = edited.filter(([key]) => !key.startsWith('a')).map(([key, text]) => {
    const [item, variant] = key.split(':').map(Number);
    return { menu_item_id: item, variant_id: variant, price: priceOf(text) };
  });
  const addonChanges: AddonPriceChange[] = edited.filter(([key]) => key.startsWith('a')).map(([key, text]) => ({ addon_id: Number(key.slice(1)), price: priceOf(text) }));
  const invalid = [...changes, ...addonChanges].some(c => c.price !== null && c.price < 0);

  const save = async (): Promise<void> => {
    const ok = await run(async () => {
      if (changes.length > 0) await saveListedPrices(listId, changes);
      if (addonChanges.length > 0) await saveListedAddonPrices(listId, addonChanges);
    }, { success: 'Prices saved', failure: 'Could not save the prices' });
    if (ok) { setDraft({}); saved.reload(); onSaved(); }
  };
  return { loading: saved.loading, error: saved.error, reload: saved.reload, valueOf, set: (key: string, v: string) => setDraft(d => ({ ...d, [key]: v })), count: edited.length, invalid, busy, save };
}
