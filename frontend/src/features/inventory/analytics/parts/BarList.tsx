export interface BarRow { key: string; label: string; value: number; text: string; note?: string }

interface Props { rows: ReadonlyArray<BarRow>; color?: string; max?: number }

/** Horizontal bars, biggest first: the label, a bar, and the figure. */
export default function BarList({ rows, color = 'bg-brand-500', max }: Props) {
  const top = max ?? Math.max(...rows.map(r => r.value), 0.0001);
  return (
    <ul className="space-y-2">
      {rows.map(r => (
        <li key={r.key} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-zinc-300 truncate">{r.label}</span><span className="font-mono text-zinc-200 flex-shrink-0">{r.text}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-raised mt-1 overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(2, (r.value / top) * 100)}%` }} /></div>
          {r.note && <p className="text-[10px] text-zinc-600 mt-0.5">{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}
