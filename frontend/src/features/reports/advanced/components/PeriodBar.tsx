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
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="min-w-0"><PillTabs tabs={TABS} active={String(span)} label="Analytics period" onSelect={k => { const s = SPANS.find(x => String(x) === k); if (s) onSpan(s); }} /></div>
        <RefreshButton onClick={onRefresh} loading={loading} />
      </div>
      {span === 'custom' && (
        <div className="flex items-end gap-3 flex-wrap">
          <div><label className="label" htmlFor="adv-from">From</label><input id="adv-from" type="date" className={`input w-44 ${bad}`} value={custom.from} max={today} onChange={e => onCustom({ ...custom, from: e.target.value })} /></div>
          <div><label className="label" htmlFor="adv-to">To</label><input id="adv-to" type="date" className={`input w-44 ${bad}`} value={custom.to} max={today} onChange={e => onCustom({ ...custom, to: e.target.value })} /></div>
        </div>
      )}
      {error && <p role="alert" className="text-red-400 text-xs">{error}</p>}
    </div>
  );
}
