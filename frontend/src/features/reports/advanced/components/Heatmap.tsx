import { buildHeatmap, hourLabel, WEEKDAYS } from 'lib/reports/advanced';
import type { HeatCell } from 'types/office/reports';

/** When visits start: weekday by hour. Darker = busier. Only the hours that had visits are drawn. */
export default function Heatmap({ cells }: { cells: ReadonlyArray<HeatCell> }) {
  const map = buildHeatmap(cells);
  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4 sm:p-5">
      <h3 className="font-bold text-white text-sm">Busy Hours</h3>
      <p className="text-zinc-500 text-xs mt-0.5 mb-4">
        {map ? `Busiest: ${WEEKDAYS[map.peak.weekday]} around ${hourLabel(map.peak.hour)} (${map.peak.visits} visit${map.peak.visits === 1 ? '' : 's'}). Use it to plan staff and prep.` : 'No visits in this period.'}
      </p>
      {map && (
        <div className="overflow-x-auto">
          <div role="img" aria-label="Visits by weekday and hour" className="grid gap-[3px]" style={{ gridTemplateColumns: `32px repeat(${map.hours.length}, minmax(18px, 1fr))`, minWidth: 32 + map.hours.length * 21 }}>
            <span />
            {map.hours.map(h => <span key={h} className="text-[9px] text-zinc-600 text-center font-mono">{hourLabel(h)}</span>)}
            {map.rows.map(row => (
              <div key={row.weekday} className="contents">
                <span className="text-[10px] text-zinc-500 self-center">{WEEKDAYS[row.weekday]}</span>
                {row.values.map((v, i) => (
                  <div key={map.hours[i]} title={`${WEEKDAYS[row.weekday]} ${hourLabel(map.hours[i])}: ${v} visit${v === 1 ? '' : 's'}`} className="h-5 rounded-[4px]"
                    style={{ background: v > 0 ? 'var(--brand,#f97316)' : 'rgb(var(--surface-raised))', opacity: v > 0 ? 0.2 + 0.8 * (v / map.max) : 1 }} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
