import { formatDayLabel } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import type { Insights } from 'lib/reports/revenue-insights';

interface Tile { label: string; value: string | null; sub: string; color?: string }
interface Props { insights: Insights; sym: string; days: number }

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A headline tile (revenue + trend) over a grid of smaller tiles that stretches to the height of its neighbour. */
export default function InsightsGrid({ insights: i, sym, days }: Props) {
  const trend = i.trendPct;
  const half = Math.floor(days / 2);
  const up = trend !== null && trend >= 0;
  const tiles: Tile[] = [
    { label: 'Best Day', value: i.bestDay ? formatMoney(i.bestDay.revenue, sym) : null, sub: i.bestDay ? formatDayLabel(i.bestDay.day) : 'No data', color: '#10b981' },
    { label: 'Quietest Day', value: i.quietestDay ? formatMoney(i.quietestDay.revenue, sym) : null, sub: i.quietestDay ? formatDayLabel(i.quietestDay.day) : 'No data', color: '#f59e0b' },
    { label: 'Active Days', value: String(i.activeDays), sub: `${Math.round((i.activeDays / days) * 100)}% of ${days} days` },
    { label: 'Best Streak', value: i.bestStreak > 0 ? plural(i.bestStreak, 'day') : null, sub: 'consecutive days with orders' },
    { label: 'Avg Visits/Day', value: i.avgOrdersPerActiveDay === null ? null : i.avgOrdersPerActiveDay.toFixed(1), sub: 'on active days' },
    { label: 'Avg Visit Value', value: i.avgOrderValue === null ? null : formatMoney(i.avgOrderValue, sym), sub: 'before tax' },
  ];
  return (
    <div className="h-full flex flex-col rounded-xl border border-surface-border bg-surface-card p-4 sm:p-5">
      <h3 className="font-bold text-white text-sm mb-1">{days}-Day Insights</h3>
      <p className="text-zinc-600 text-xs mb-4">Trends and patterns from the last {days} days (amounts are before tax)</p>
      <div className="rounded-xl border border-brand-500/30 bg-brand-500/10 p-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-zinc-500 text-[10px] uppercase tracking-wide font-semibold">Total Revenue</p>
          <p className="font-mono font-bold text-2xl sm:text-3xl text-brand-400 leading-tight">{formatMoney(i.totalRevenue, sym)}</p>
          <p className="text-zinc-500 text-[11px] mt-0.5">{plural(i.totalOrders, 'visit')} · {formatMoney(i.totalRevenue / days, sym)}/day</p>
        </div>
        <div className="text-right">
          <p className={`font-mono font-bold text-lg ${trend === null ? 'text-zinc-600' : up ? 'text-emerald-400' : 'text-red-400'}`}>
            {trend === null ? 'No trend yet' : `${up ? '▲ +' : '▼ '}${trend.toFixed(1)}%`}
          </p>
          <p className="text-zinc-500 text-[11px]">{trend === null ? 'Insufficient data' : `vs the ${half} days before`}</p>
        </div>
      </div>
      <div className="mt-3 flex-1 grid grid-cols-2 xl:grid-cols-3 auto-rows-fr gap-3">
        {tiles.map(t => (
          <div key={t.label} className="rounded-lg bg-surface-raised border border-surface-border p-3 flex flex-col justify-center">
            <p className="text-zinc-600 text-[10px] uppercase tracking-wide mb-1 font-semibold">{t.label}</p>
            {t.value ? <p className="font-mono font-bold text-base" style={t.color ? { color: t.color } : undefined}>{t.value}</p> : <p className="text-zinc-700 text-xs">No data</p>}
            <p className="text-zinc-500 text-[10px] mt-0.5">{t.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
