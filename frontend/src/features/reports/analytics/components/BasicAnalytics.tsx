import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { TopItemsPanel } from 'features/admin/floor/components/panels/TodayPanels';
import { formatMoney, sumLines } from 'lib/format/money';
import { useSettings } from 'state/settings/useSettings';
import { useAnalytics } from '../hooks/useAnalytics';
import DailyBars from './DailyBars';
import KpiCards from './KpiCards';

/** The simple view: how did today go, and the last week at a glance. */
export default function BasicAnalytics() {
  const sym = useSettings().currency_symbol || '₹';
  const a = useAnalytics();
  if (a.loading) return <PageSpinner />;
  const total = sumLines(a.days.map(d => ({ price: d.revenue, quantity: 1 })));

  return (
    <div className="space-y-4">
      <ErrorNotice error={a.error} onRetry={a.reload} fallback="Could not load the reports" />
      <KpiCards summary={a.summary} sym={sym} />
      <DailyBars title="Daily Revenue" subtitle="Last 7 days, before tax" empty={!a.hasChartData} days={a.days} height={100}
        value={d => d.revenue} hint={d => `${formatMoney(d.revenue, sym)} · ${d.orders} visits`} color="#f97316" pastColor="#f9731660" todayClass="text-brand-500"
        headline={<><p className="font-mono font-bold text-white text-sm sm:text-base leading-tight">{formatMoney(total, sym)}</p><p className="text-zinc-600 text-[10px] mt-0.5 whitespace-nowrap">avg {formatMoney(total / a.days.length, sym)}/day</p></>} />
      <TopItemsPanel summary={a.summary} sym={sym} />
    </div>
  );
}
