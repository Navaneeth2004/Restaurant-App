import { elapsedLabel } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import { changePct } from 'lib/reports/advanced';
import type { PeriodSummary } from 'types/office/reports';

interface Props { cur: PeriodSummary; prior: PeriodSummary; sym: string; previousLabel: string }

function Delta({ pct, neutral = false }: { pct: number | null; neutral?: boolean }) {
  if (pct === null) return <span className="text-zinc-600 text-[11px]">no earlier data</span>;
  const up = pct >= 0;
  const tone = neutral ? 'text-zinc-400' : up ? 'text-emerald-400' : 'text-red-400';
  return <span className={`text-[11px] font-semibold ${tone}`}>{up ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%</span>;
}

/** The four headline numbers of the period, each against the period before it. */
export default function CompareCards({ cur, prior, sym, previousLabel }: Props) {
  const minutes = cur.avg_minutes !== null && prior.avg_minutes !== null ? changePct(cur.avg_minutes, prior.avg_minutes) : null;
  const tiles = [
    { label: 'Revenue', value: formatMoney(cur.revenue, sym), sub: 'before tax', delta: <Delta pct={changePct(cur.revenue, prior.revenue)} />, accent: true },
    { label: 'Visits', value: String(cur.visits), sub: 'closed bills', delta: <Delta pct={changePct(cur.visits, prior.visits)} /> },
    { label: 'Average Bill', value: formatMoney(cur.avg_bill, sym), sub: 'per visit, before tax', delta: <Delta pct={changePct(cur.avg_bill, prior.avg_bill)} /> },
    { label: 'Time at Table', value: cur.avg_minutes === null ? '—' : elapsedLabel(cur.avg_minutes), sub: 'average per visit', delta: <Delta pct={minutes} neutral /> },
  ];
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map(t => (
          <div key={t.label} className="rounded-xl border border-surface-border bg-surface-card p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">{t.label}</p>
            <p className={`font-mono font-bold text-2xl leading-tight break-all ${t.accent ? 'text-brand-400' : 'text-white'}`}>{t.value}</p>
            <p className="text-zinc-600 text-xs mt-1">{t.sub}</p>
            <div className="mt-2">{t.delta}</div>
          </div>
        ))}
      </div>
      <p className="text-zinc-600 text-[11px] mt-2">Changes compare with {previousLabel}.</p>
    </div>
  );
}
