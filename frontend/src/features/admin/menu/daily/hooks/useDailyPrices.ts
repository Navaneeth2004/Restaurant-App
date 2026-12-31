import { useState } from 'react';
import { markDailyPrice, setDailyPrices } from 'api/restaurant/catalog.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { parseNumber } from 'lib/input/input';
import type { MenuItem } from 'types/restaurant/catalog';

/** The prices typed for today (text, by item id), saving them, and choosing which items change price every day. */
export function useDailyPrices(onChanged: () => void) {
  const [typed, setTyped] = useState<Record<number, string>>({});
  const { busy, run } = useToastAction();

  const valueOf = (item: MenuItem): string => typed[item.id] ?? item.price.toFixed(2);
  const save = async (items: ReadonlyArray<MenuItem>): Promise<void> => {
    const prices = items.map(i => ({ id: i.id, price: parseNumber(valueOf(i)) }));
    if (prices.some(p => p.price === null || p.price < 0)) return;
    const ok = await run(() => setDailyPrices(prices.map(p => ({ id: p.id, price: p.price ?? 0 }))), { success: "Today's prices saved", failure: 'Could not save the prices' });
    if (ok) { setTyped({}); onChanged(); }
  };
  const mark = async (item: MenuItem, daily: boolean): Promise<void> => {
    if (await run(() => markDailyPrice(item.id, daily), { failure: 'Could not change the item' })) onChanged();
  };
  const bad = (items: ReadonlyArray<MenuItem>): boolean => items.some(i => { const p = parseNumber(valueOf(i)); return p === null || p < 0; });
  return { valueOf, set: (id: number, v: string) => setTyped(t => ({ ...t, [id]: v })), save, mark, bad, busy };
}
