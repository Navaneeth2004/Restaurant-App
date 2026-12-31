import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { formatMoney } from 'lib/format/money';
import type { MenuItem } from 'types/restaurant/catalog';
import { addonKeyOf, keyOf, usePriceGrid } from '../hooks/usePriceGrid';

interface Props { listId: number; items: ReadonlyArray<MenuItem>; sym: string; onSaved: () => void }

interface Row { key: string; label: string; normal: number; item: MenuItem; variantId: number }

const rowsOf = (items: ReadonlyArray<MenuItem>): Row[] => items.flatMap(item => {
  const variants = item.variants ?? [];
  return variants.length === 0
    ? [{ key: keyOf(item.id, 0), label: item.name, normal: item.price, item, variantId: 0 }]
    : variants.map(v => ({ key: keyOf(item.id, v.id), label: `${item.name} (${v.name})`, normal: v.price, item, variantId: v.id }));
});

/** Each add-on once (several items may offer it), with the group it belongs to. */
const addonRows = (items: ReadonlyArray<MenuItem>): Row[] => {
  const seen = new Map<number, Row>();
  for (const g of items.flatMap(i => i.addon_groups ?? [])) {
    for (const a of g.addons) if (!seen.has(a.id)) seen.set(a.id, { key: addonKeyOf(a.id), label: `${a.name} (${g.name})`, normal: a.price, item: items[0], variantId: 0 });
  }
  return [...seen.values()];
};

/** Every item and add-on with its normal price and what it costs on this list. Leave a price empty to keep the normal one. */
export default function PriceGrid({ listId, items, sym, onSaved }: Props) {
  const g = usePriceGrid(listId, onSaved);
  const rows = [...rowsOf(items.filter(i => i.open_max === null || i.open_max === undefined)), ...addonRows(items)];
  return (
    <div>
      <ErrorNotice error={g.error} onRetry={g.reload} fallback="Could not load this list" />
      {g.loading && <PageSpinner />}
      <ul className="divide-y divide-surface-border/50 rounded-lg border border-surface-border/60 px-3 max-h-[50vh] overflow-y-auto">
        {rows.map(r => (
          <li key={r.key} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0"><p className="text-sm text-white truncate">{r.label}</p><p className="text-[11px] text-zinc-500">Normal {formatMoney(r.normal, sym)}</p></div>
            <input aria-label={`Price of ${r.label} on this list`} className="input w-28 font-mono text-right" type="number" min="0" step="0.50" placeholder={r.normal.toFixed(2)}
              value={g.valueOf(r.key)} onChange={e => g.set(r.key, e.target.value)} />
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between mt-3">
        <p className="text-zinc-500 text-xs">{g.count === 0 ? 'Nothing changed' : `${g.count} price${g.count === 1 ? '' : 's'} changed`}</p>
        <button type="button" className="btn btn-brand btn-sm" disabled={g.count === 0 || g.invalid || g.busy} onClick={() => void g.save()}>Save prices</button>
      </div>
    </div>
  );
}
