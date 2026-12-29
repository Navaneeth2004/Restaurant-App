import { formatDayLabel } from 'lib/format/local-time';

interface Props { days: ReadonlyArray<{ date: string; value: number }>; label: string; color?: string; format: (n: number) => string; height?: number }

/** One bar per day with data. The labels under it are the first and last day. */
export default function DayBars({ days, label, color = 'bg-brand-500', format, height = 96 }: Props) {
  const max = Math.max(...days.map(d => d.value), 0.0001);
  return (
    <div>
      <div role="img" aria-label={`${label}, ${days.length} days`} className="flex items-end gap-px" style={{ height }}>
        {days.map(d => (
          <div key={d.date} className="flex-1 flex items-end h-full" title={`${formatDayLabel(d.date)}: ${format(d.value)}`}>
            <div className={`w-full rounded-t-sm ${color}`} style={{ height: Math.max(2, Math.round((d.value / max) * (height - 4))) }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-1.5 text-[9px] font-mono text-zinc-600"><span>{formatDayLabel(days[0].date)}</span><span>{formatDayLabel(days[days.length - 1].date)}</span></div>
    </div>
  );
}
