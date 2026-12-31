import { formatMoney } from 'lib/format/money';
import { needsChoice } from 'lib/orders/items/item-options';
import type { MenuItem } from 'types/restaurant/catalog';

interface Props { menu: ReadonlyArray<MenuItem>; qty: Record<number, number>; sym: string; onChange: (id: number, delta: number) => void; onChoose: (item: MenuItem) => void }

/** Every menu item: a − / + to say how many were sold, or "Choose" where the item needs a portion, add-ons, a weight or a price. Prices come from the menu. */
export default function LateItems({ menu, qty, sym, onChange, onChoose }: Props) {
  return (
    <ul className="max-h-56 overflow-y-auto rounded-lg border border-surface-border divide-y divide-surface-border/50">
      {menu.map(m => (
        <li key={m.id} className="flex items-center gap-2 px-3 py-1.5">
          <span className="flex-1 min-w-0 text-xs text-white truncate">{m.name}{!m.available && <span className="ml-1.5 text-[10px] text-zinc-500">off now</span>}</span>
          {needsChoice(m) ? (
            <button type="button" aria-label={`Choose ${m.name}`} className="btn btn-sm" onClick={() => onChoose(m)}>Choose…</button>
          ) : (
            <>
              <span className="font-mono text-zinc-500 text-xs">{formatMoney(m.price, sym)}</span>
              <button type="button" aria-label={`One less ${m.name}`} className="btn btn-sm" disabled={(qty[m.id] ?? 0) === 0} onClick={() => onChange(m.id, -1)}>−</button>
              <span className="w-6 text-center text-xs font-mono text-white">{qty[m.id] ?? 0}</span>
              <button type="button" aria-label={`One more ${m.name}`} className="btn btn-sm" onClick={() => onChange(m.id, 1)}>+</button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
