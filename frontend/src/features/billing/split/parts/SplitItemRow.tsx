import { formatMoney } from 'lib/format/money';
import { qtyLead } from 'lib/orders/items/item-text';
import { keyOf, type Shares, type SplitItem } from 'features/billing/split/split-input';

interface Props { item: SplitItem; guests: number; shares: Shares; left: number; sym: string; onMove: (guest: number, dir: 1 | -1) => void }

const STEP = 'w-8 h-8 rounded-lg border border-surface-border bg-surface-raised text-white leading-none disabled:opacity-30';

/** One item of the table and a stepper per guest: how many of it each guest has. */
export default function SplitItemRow({ item, guests, shares, left, sym, onMove }: Props) {
  const done = Math.abs(left) < 0.0005;
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-white min-w-0 truncate">{qtyLead(item)} {item.name} <span className="text-zinc-500 text-xs">{formatMoney(item.price, sym)}</span></p>
        <span className={`text-[11px] flex-shrink-0 ${done ? 'text-emerald-400' : 'text-amber-400'}`}>{done ? 'all shared' : `${left} still to share`}</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
        {Array.from({ length: guests }, (_, g) => {
          const mine = shares[keyOf(item.id, g)] ?? 0;
          return (
            <div key={g} className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 w-12">Guest {g + 1}</span>
              <button type="button" className={STEP} aria-label={`Less ${item.name} for guest ${g + 1}`} disabled={mine <= 0} onClick={() => onMove(g, -1)}>−</button>
              <span className="w-8 text-center font-mono text-sm text-white">{mine}</span>
              <button type="button" className={STEP} aria-label={`More ${item.name} for guest ${g + 1}`} disabled={left <= 0.0005} onClick={() => onMove(g, 1)}>+</button>
            </div>
          );
        })}
      </div>
    </li>
  );
}
