import { useCallback, useState } from 'react';
import { creditInfo } from 'api/credit/credit-notes.api';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useAsync } from 'hooks/async/useAsync';
import { formatDateTime } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import { qtyLead } from 'lib/orders/items/item-text';
import type { CreditNote } from 'types/credit/credit-notes';
import CreditNotePaper from './CreditNotePaper';

/** The credit notes issued for this bill, newest last: number, what went back, why, who approved. Nothing is shown when there are none. */
export default function CreditNotes({ orderId, sym, version }: { orderId: string; sym: string; version: number }) {
  const load = useCallback((s: AbortSignal) => creditInfo(orderId, s).then(i => ({ ...i, version })), [orderId, version]);
  const { data, error, reload } = useAsync(load);
  const [shown, setShown] = useState<CreditNote | null>(null);
  if (!error && (!data || data.notes.length === 0)) return null;
  return (
    <div className="px-4 py-3 border-t border-surface-border/60">
      {shown && <CreditNotePaper note={shown} sym={sym} onClose={() => setShown(null)} />}
      <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 mb-2">Credit notes</p>
      <ErrorNotice error={error} onRetry={reload} fallback="Could not load the credit notes" />
      <ul className="divide-y divide-surface-border/50">
        {data?.notes.map(n => (
          <li key={n.id} className="py-2 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold text-amber-400">{n.label} <span className="text-zinc-500 font-normal">for invoice {n.invoice_no}</span></p>
              <p className="font-mono text-xs text-white flex-shrink-0">− {formatMoney(n.total, sym)}</p>
            </div>
            <p className="text-zinc-400 text-[11px] mt-0.5">{n.lines.map(l => `${qtyLead(l)} ${l.name}`).join(', ')}</p>
            <p className="text-zinc-500 text-[11px] mt-0.5">{formatDateTime(n.created_at)} · returned by {n.refund_method}{n.by_name ? ` · by ${n.by_name}` : ''}{n.approved_by ? ` · approved by ${n.approved_by}` : ''}</p>
            <p className="text-zinc-300 text-[11px] mt-0.5">Reason: {n.reason}</p>
            <button type="button" onClick={() => setShown(n)} className="text-[11px] font-semibold text-brand-400 hover:underline mt-1">Print credit note</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
