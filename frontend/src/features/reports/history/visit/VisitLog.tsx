import { useCallback } from 'react';
import { listVisitEvents } from 'api/restaurant/orders.api';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useAsync } from 'hooks/async/useAsync';
import BillEventLine from 'features/reports/components/BillEventLine';

/** What happened to this bill (printed, reprinted, edited, cancelled after printing ...), from the permanent bill log. */
export default function VisitLog({ orderId, sym }: { orderId: string; sym: string }) {
  const load = useCallback((s: AbortSignal) => listVisitEvents(orderId, s), [orderId]);
  const { data, loading, error, reload } = useAsync(load);
  return (
    <div className="px-4 py-3 border-t border-surface-border/60">
      <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 mb-2">Bill log</p>
      <ErrorNotice error={error} onRetry={reload} fallback="Could not load the bill log" />
      {loading && !data && <p className="text-zinc-600 text-xs">Loading…</p>}
      {data && data.length === 0 && <p className="text-zinc-600 text-xs">Nothing has happened to this bill since it was closed.</p>}
      {data && data.length > 0 && <ul className="divide-y divide-surface-border/50">{data.map(e => <BillEventLine key={e.id} event={e} sym={sym} />)}</ul>}
    </div>
  );
}
