import PillTabs from 'components/layout/PillTabs';
import RefreshButton from 'components/ui/base/RefreshButton';
import { todayStr } from 'lib/format/local-time';
import type { Period } from 'api/restaurant/inventory-analytics.api';

export type Span = 7 | 30 | 90 | 'custom';
export const SPANS: ReadonlyArray<Span> = [7, 30, 90, 'custom'];
const TABS = SPANS.map(s => ({ key: String(s), label: s === 'custom' ? 'Custom' : `${s} days` }));

export interface BarProps { span: Span; onSpan: (s: Span) => void; custom: Period; onCustom: (p: Period) => void; error: string; loading: boolean; onRefresh: () => void }

/** The same period picker as Reports → Analytics: 7 / 30 / 90 days or a custom range, and a refresh button. */
export default function PeriodBar({ span, onSpan, custom, onCustom, error, loading, onRefresh }: BarProps) {
  const today = todayStr();
  const field = `input w-full px-2.5 text-[13px] ${error ? 'border-red-500/60' : ''}`;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="min-w-0"><PillTabs tabs={TABS} active={String(span)} label="Inventory period" onSelect={k => { const s = SPANS.find(x => String(x) === k); if (s) onSpan(s); }} /></div>
        <RefreshButton onClick={onRefresh} loading={loading} />
      </div>
      {span === 'custom' && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-surface-border bg-surface-card p-3 sm:w-fit sm:grid-cols-[11rem,11rem]">
          <div className="min-w-0"><label className="label" htmlFor="ia-from">From</label><input id="ia-from" type="date" className={field} value={custom.from} max={today} onChange={e => onCustom({ ...custom, from: e.target.value })} /></div>
          <div className="min-w-0"><label className="label" htmlFor="ia-to">To</label><input id="ia-to" type="date" className={field} value={custom.to} max={today} onChange={e => onCustom({ ...custom, to: e.target.value })} /></div>
        </div>
      )}
      {error && <p role="alert" className="text-red-400 text-xs">{error}</p>}
    </div>
  );
}
