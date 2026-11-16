import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import DailyBars from 'features/reports/analytics/components/DailyBars';
import InsightsGrid from 'features/reports/analytics/components/InsightsGrid';
import WeekdayPanel from 'features/reports/analytics/components/WeekdayPanel';
import { formatDayLabel, todayStr } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import { useSettings } from 'state/settings/useSettings';
import { useAdvanced } from '../hooks/useAdvanced';
import AdvancedDownloads from './AdvancedDownloads';
import CompareCards from './CompareCards';
import Heatmap from './Heatmap';
import ItemsPanel from './ItemsPanel';
import MixPanels from './MixPanels';
import PeriodBar from './PeriodBar';

/** The full analytics view: a period compared with the one before, trends, busy hours, items and the money mix. */
export default function AdvancedAnalytics() {
  const sym = useSettings().currency_symbol || '₹';
  const a = useAdvanced();
  const d = a.data;
  const v = a.view;

  return (
    <div className="space-y-4">
      <PeriodBar span={a.span} onSpan={a.setSpan} custom={a.custom} onCustom={a.setCustom} error={a.rangeError} loading={a.loading} onRefresh={a.reload} />
      <ErrorNotice error={a.error} onRetry={a.reload} fallback="Could not load the analytics" />
      {!d || !v ? (a.loading && !a.rangeError && <PageSpinner />) : d.current.visits === 0 ? (
        <EmptyState title="No closed visits in this period" hint="Pick a different period above." />
      ) : (
        <div className={`space-y-4 ${a.loading ? 'opacity-60' : ''}`} aria-busy={a.loading}>
          <CompareCards cur={d.current} prior={d.prior} sym={sym} previousLabel={`the ${d.period.days} days before (${formatDayLabel(d.previous.from)} – ${formatDayLabel(d.previous.to)})`} />
          <DailyBars title="Daily Revenue" subtitle={`${d.period.days} days, before tax`} empty={false} days={v.days} height={110}
            value={x => x.revenue} hint={x => `${formatMoney(x.revenue, sym)} · ${x.orders} visits`} color="#f97316" pastColor="#f9731660" todayClass="text-brand-500"
            endLabel={d.period.to === todayStr() ? 'Today' : formatDayLabel(d.period.to)}
            headline={<p className="font-mono font-bold text-white text-sm sm:text-base leading-tight">{formatMoney(d.current.revenue, sym)}</p>} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <InsightsGrid insights={v.insights} sym={sym} days={d.period.days} />
            <WeekdayPanel stats={v.weekdays} todayWeekday={d.period.to === todayStr() ? v.endWeekday : -1} sym={sym} days={d.period.days} />
          </div>
          <Heatmap cells={d.heatmap} />
          <ItemsPanel items={d.items} sym={sym} />
          <MixPanels report={d} sym={sym} />
          <AdvancedDownloads report={d} sym={sym} />
        </div>
      )}
    </div>
  );
}
