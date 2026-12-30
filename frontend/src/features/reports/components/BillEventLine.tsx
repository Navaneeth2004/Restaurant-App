import { formatDateTime } from 'lib/format/local-time';
import { EVENT_LABEL, eventSummary, isAlert } from 'lib/orders/bill/bill-events';
import type { BillEvent } from 'types/restaurant/orders';

interface Props { event: BillEvent; sym: string; showWhere?: boolean }

/** One line of the bill log: what happened, when, who did it (and who approved it), why, and the figures. */
export default function BillEventLine({ event: e, sym, showWhere = false }: Props) {
  const summary = eventSummary(e, sym);
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <p className={`text-xs font-semibold ${isAlert(e.kind) ? 'text-amber-400' : 'text-zinc-200'}`}>{EVENT_LABEL[e.kind]}</p>
        <p className="text-zinc-500 text-[10px] flex-shrink-0">{formatDateTime(e.at)}</p>
      </div>
      {showWhere && <p className="text-zinc-400 text-[11px] mt-0.5">{e.table_label || e.table_id}{e.invoice_no ? ` · invoice ${e.invoice_no}` : ''}</p>}
      <p className="text-zinc-500 text-[11px] mt-0.5">
        {e.by_name ? `By ${e.by_name}` : 'By the app'}{e.approved_by ? ` · approved by ${e.approved_by}` : ''}
      </p>
      {e.reason && <p className="text-zinc-300 text-[11px] mt-0.5">Reason: {e.reason}</p>}
      {summary && <p className="text-zinc-400 text-[11px] mt-0.5">{summary}</p>}
    </li>
  );
}
