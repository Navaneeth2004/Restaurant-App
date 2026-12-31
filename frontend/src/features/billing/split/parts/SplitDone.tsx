import { useState } from 'react';
import Icon from 'components/ui/base/Icon';
import ReprintBill from 'features/reports/history/visit/ReprintBill';
import { formatMoney } from 'lib/format/money';
import { parseTaxPercent } from 'lib/orders/bill/bill';
import { groupVisits, type Visit } from 'lib/orders/visits';
import { useSettings } from 'state/settings/useSettings';
import type { SplitResult } from 'types/restaurant/orders';

type Part = SplitResult['parts'][number];

/** The bills the split made. Each can be printed right here (it is the first print of that bill, not a duplicate). */
export default function SplitDone({ result, sym, onDone }: { result: SplitResult; sym: string; onDone: () => void }) {
  const [printing, setPrinting] = useState<Visit | null>(null);
  const rate = parseTaxPercent(useSettings().tax_percent);
  const visitOf = (p: Part): Visit | null => groupVisits(p.orders.map((o, i) => (i === 0 ? { ...o, bill: p.bill } : o)), rate)[0] ?? null;
  return (
    <>
      {printing && <ReprintBill visit={printing} onClose={() => setPrinting(null)} />}
      <h3 className="font-bold text-white text-base">{result.parts.length} bills closed</h3>
      <p className="text-zinc-500 text-xs mt-0.5 mb-3">Each has its own invoice number. Print each bill for its guest, or find it later in Reports → History.</p>
      <ul className="divide-y divide-surface-border/50 rounded-lg border border-surface-border/60 px-3">
        {result.parts.map((p, i) => (
          <li key={p.order_id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
            <span className="text-white min-w-0">Guest {i + 1} <span className="text-zinc-500 text-xs">· {p.invoice_no ? `invoice ${p.invoice_no}` : 'no invoice'} · {p.payment_method}</span></span>
            <span className="flex items-center gap-2 flex-shrink-0">
              <span className="font-mono text-white">{formatMoney(p.total, sym)}</span>
              <button type="button" aria-label={`Print the bill of guest ${i + 1}`} className="w-8 h-8 rounded-lg border border-surface-border bg-surface-raised text-zinc-300 hover:text-white flex items-center justify-center"
                onClick={() => setPrinting(visitOf(p))}><Icon name="printer" className="w-4 h-4" /></button>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-brand w-full mt-4 text-sm" onClick={onDone}>Done</button>
    </>
  );
}
