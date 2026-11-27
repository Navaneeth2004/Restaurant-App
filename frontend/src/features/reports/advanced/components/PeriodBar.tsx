import PillTabs from 'components/layout/PillTabs';
import RefreshButton from 'components/ui/base/RefreshButton';
import { todayStr } from 'lib/format/local-time';
import type { Range } from 'api/office/export.api';
import { Span, SPANS } from '../hooks/useAdvanced';

const TABS = SPANS.map(s => ({ key: String(s), label: s === 'custom' ? 'Custom' : `${s} days` }));
interface Props { span: Span; onSpan: (s: Span) => void; custom: Range; onCustom: (r: Range) => void; error: string; loading: boolean; onRefresh: () => void }

export default function PeriodBar({ span, onSpan, custom, onCustom, error, loading, onRefresh }: Props) {
  const today = todayStr();
  const bad = error ? 'border-red-500/60' : '';
  const field = `input w-full px-2.5 text-[13px] ${bad}`;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="min-w-0"><PillTabs tabs={TABS} active={String(span)} label="Analytics period" onSelect={k => { const s = SPANS.find(x => String(x) === k); if (s) onSpan(s); }} /></div>
        <RefreshButton onClick={onRefresh} loading={loading} />
      </div>
      {span === 'custom' && (
        /* side by side on every width: one compact card instead of two full-width boxes */
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-surface-border bg-surface-card p-3 sm:w-fit sm:grid-cols-[11rem,11rem]">
          <div className="min-w-0"><label className="label" htmlFor="adv-from">From</label><input id="adv-from" type="date" className={field} value={custom.from} max={today} onChange={e => onCustom({ ...custom, from: e.target.value })} /></div>
          <div className="min-w-0"><label className="label" htmlFor="adv-to">To</label><input id="adv-to" type="date" className={field} value={custom.to} max={today} onChange={e => onCustom({ ...custom, to: e.target.value })} /></div>
        </div>
      )}
      {error && <p role="alert" className="text-red-400 text-xs">{error}</p>}
    </div>
  );
}
