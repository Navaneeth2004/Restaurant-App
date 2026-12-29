import { formatMoney } from 'lib/format/money';
import type { Summary } from 'types/restaurant/inventory-analytics';

/** The first things the owner looks at: money in stock, bought, wasted, used and sold, and how many items need attention. */
export default function Tiles({ s, sym, leftover, fromSales = false }: { s: Summary; sym: string; leftover: number; fromSales?: boolean }) {
  const tiles: Array<{ label: string; value: string; sub: string; tone?: string }> = [
    { label: 'Stock value', value: formatMoney(s.stock_value, sym), sub: `${s.ingredients} ingredients` },
    { label: 'Bought', value: formatMoney(s.purchases_value, sym), sub: 'received in this period' },
    { label: 'Wasted', value: formatMoney(s.wastage_value, sym), sub: s.wastage_pct === null ? 'no purchases to compare' : `${s.wastage_pct}% of what you bought`, tone: s.wastage_pct !== null && s.wastage_pct >= 10 ? 'text-amber-400' : undefined },
    fromSales
      ? { label: 'Used (by sales)', value: formatMoney(s.used_value, sym), sub: 'what the recipes took' }
      : { label: 'Used (counted)', value: formatMoney(s.used_value, sym), sub: 'missing at stocktakes' },
    { label: 'Sales', value: formatMoney(s.sales, sym), sub: `${s.items_sold} items · ${s.bills} bills`, tone: 'text-brand-400' },
    { label: 'Need attention', value: String(s.low_count + s.out_count), sub: `${s.out_count} out · ${s.low_count} low`, tone: s.low_count + s.out_count > 0 ? 'text-amber-400' : undefined },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
      {tiles.map(t => (
        <div key={t.label} className="rounded-xl border border-surface-border bg-surface-card p-3.5 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">{t.label}</p>
          <p className={`font-mono font-bold text-xl leading-tight break-words ${t.tone ?? 'text-white'}`}>{t.value}</p>
          <p className="text-zinc-600 text-[11px] mt-1.5">{t.sub}</p>
        </div>
      ))}
    </div>
  );
}
