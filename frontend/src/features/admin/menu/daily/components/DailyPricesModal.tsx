import Modal from 'components/ui/base/Modal';
import type { MenuItem } from 'types/restaurant/catalog';
import { useDailyPrices } from '../hooks/useDailyPrices';

interface Props { items: ReadonlyArray<MenuItem>; sym: string; onChanged: () => void; onClose: () => void }

/** Today's prices: set every item whose price changes daily (fish, vegetables) in one go, instead of editing the menu item by item. */
export default function DailyPricesModal({ items, sym, onChanged, onClose }: Props) {
  const d = useDailyPrices(onChanged);
  const daily = items.filter(i => i.daily_price === 1);
  const others = items.filter(i => i.daily_price !== 1 && (i.open_max === null || i.open_max === undefined) && !(i.variants ?? []).length);
  return (
    <Modal title="Today's prices" onClose={onClose} sheet showClose className="max-w-xl">
      <h3 className="font-bold text-white text-base pr-10">Today's prices</h3>
      <p className="text-zinc-500 text-xs mt-0.5 mb-4">Items whose price changes every day. Set them here each morning. Until a price is set today the waiter sees "Price not set today" on the item, and customers scanning the table QR do not see it at all.</p>
      {daily.length === 0 ? <p className="text-zinc-500 text-sm py-4 text-center">No items yet. Choose the items below whose price changes daily.</p> : (
        <>
          <ul className="divide-y divide-surface-border/50 rounded-lg border border-surface-border/60 px-3">
            {daily.map(i => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="text-sm text-white truncate">{i.name}</p><p className={`text-[11px] ${i.price_stale ? 'text-amber-400' : 'text-emerald-400'}`}>{i.price_stale ? 'Not set today' : 'Set today'}</p></div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-zinc-500 text-xs">{sym}</span>
                  <input aria-label={`Today's price of ${i.name}`} className="input w-28 font-mono text-right" type="number" min="0" step="0.50" value={d.valueOf(i)} onChange={e => d.set(i.id, e.target.value)} />
                  <button type="button" className="text-xs text-zinc-500 hover:text-red-400" disabled={d.busy} onClick={() => void d.mark(i, false)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-brand w-full mt-3" disabled={d.busy || d.bad(daily)} onClick={() => void d.save(daily)}>Save today's prices</button>
        </>
      )}
      {others.length > 0 && (
        <div className="mt-5">
          <label className="label" htmlFor="daily-add">Add an item whose price changes every day</label>
          <select id="daily-add" className="input w-full" value="" disabled={d.busy} onChange={e => { const item = others.find(o => o.id === Number(e.target.value)); if (item) void d.mark(item, true); }}>
            <option value="">Choose an item…</option>
            {others.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      )}
    </Modal>
  );
}
