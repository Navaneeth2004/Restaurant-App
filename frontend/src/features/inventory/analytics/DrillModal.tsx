import { useCallback } from 'react';
import { ingredientSeries, Period } from 'api/restaurant/inventory-analytics.api';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useAsync } from 'hooks/async/useAsync';
import { formatDate } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import DayBars from './parts/DayBars';

interface Props { id: number; period: Period; sym: string; onClose: () => void }

/** One ingredient over the chosen period: its stock level every day, what came in, what was wasted and the prices paid. */
export default function DrillModal({ id, period, sym, onClose }: Props) {
  const load = useCallback((s: AbortSignal) => ingredientSeries(id, period, s), [id, period]);
  const a = useAsync(load);
  const s = a.data;
  return (
    <Modal title="Ingredient detail" className="max-w-lg" onClose={onClose} showClose>
      {a.loading && !s && <PageSpinner />}
      <ErrorNotice error={a.error} onRetry={a.reload} fallback="Could not load the ingredient" />
      {s && (
        <div className="space-y-4">
          <h3 className="font-bold text-white text-base">{s.name}</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-surface-raised p-2"><p className="text-[10px] text-zinc-500 uppercase">Now</p><p className="font-mono text-sm text-white">{s.days.length ? s.days[s.days.length - 1].stock : 0} {s.unit}</p></div>
            <div className="rounded-lg bg-surface-raised p-2"><p className="text-[10px] text-zinc-500 uppercase">Received</p><p className="font-mono text-sm text-emerald-400">{s.purchased} {s.unit}</p></div>
            <div className="rounded-lg bg-surface-raised p-2"><p className="text-[10px] text-zinc-500 uppercase">Wasted</p><p className="font-mono text-sm text-amber-400">{s.wasted} {s.unit}</p></div>
          </div>
          <div><p className="text-xs text-zinc-500 mb-2">Stock at the end of each day (low at {s.low_level} {s.unit})</p>
            <DayBars days={s.days.map(d => ({ date: d.date, value: d.stock }))} label={`${s.name} stock`} format={n => `${n} ${s.unit}`} /></div>
          {s.prices.length > 0 && (
            <div><p className="text-xs text-zinc-500 mb-1">Prices paid</p>
              <ul className="max-h-32 overflow-y-auto divide-y divide-surface-border">
                {[...s.prices].reverse().slice(0, 12).map(p => <li key={p.at} className="flex justify-between py-1 text-xs"><span className="text-zinc-400">{formatDate(p.at)}</span><span className="font-mono text-zinc-200">{formatMoney(p.price, sym)}/{s.unit}</span></li>)}
              </ul></div>)}
        </div>)}
    </Modal>
  );
}
