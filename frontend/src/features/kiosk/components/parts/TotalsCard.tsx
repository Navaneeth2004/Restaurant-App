import { BillTotals } from 'lib/orders/bill/bill';
import { formatMoney } from 'lib/format/money';
import { totalRows } from 'lib/orders/bill/bill-rows';

interface Props { totals: BillTotals; taxPercent: string; sym: string; label: string }

export default function TotalsCard({ totals, taxPercent, sym, label }: Props) {
  const rows = totalRows(totals, Number(taxPercent) || 0, false);
  return (
    <div className="rounded-xl border border-surface-border bg-surface-card px-4 py-3.5">
      {rows.map(r => (
        <div key={r.label} className="flex justify-between text-xs text-zinc-500 mb-1"><span>{r.label}</span>
          <span className="font-mono">{r.kind === 'minus' ? '− ' : ''}{formatMoney(r.amount, sym)}</span></div>
      ))}
      <div className="flex justify-between items-center mt-1.5">
        <span className="text-white text-sm font-bold">{label}</span>
        <span className="font-mono font-extrabold text-brand-400 text-lg">{formatMoney(totals.total, sym)}</span>
      </div>
    </div>
  );
}
