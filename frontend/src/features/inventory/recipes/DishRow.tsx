import { formatMoney } from 'lib/format/money';
import type { Dish } from 'types/restaurant/recipes';

/** One dish: its price, what a portion costs, the margin, and how much it sold. Tapping opens its recipe. */
export default function DishRow({ d, sym, onOpen }: { d: Dish; sym: string; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-surface-raised transition-colors">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-100 truncate">{d.name}</p>
          <p className="text-[11px] text-zinc-500 truncate">{d.category} · {formatMoney(d.price, sym)}{d.sold > 0 ? ` · sold ${d.sold} in 30 days` : ''}</p>
        </div>
        {d.has_recipe && d.cost !== null ? (
          <div className="text-right flex-shrink-0">
            <p className="text-xs font-mono text-zinc-300">Cost {formatMoney(d.cost, sym)}</p>
            <p className={`text-[11px] font-mono ${(d.margin_pct ?? 0) < 30 ? 'text-amber-400' : 'text-emerald-400'}`}>{d.margin_pct === null ? '' : `${d.margin_pct}% margin`}</p>
          </div>
        ) : <span className="text-[11px] font-semibold text-brand-400 flex-shrink-0">Add recipe</span>}
      </button>
    </li>
  );
}
