interface Row { label: string; value: string; pct: number; sub?: string }
interface Props { title: string; subtitle?: string; rows: ReadonlyArray<Row>; color?: string }

/** A titled card of horizontal bars. `pct` is the bar length (0-100). */
export default function BarList({ title, subtitle, rows, color = 'var(--brand,#f97316)' }: Props) {
  return (
    <div className="h-full rounded-xl border border-surface-border bg-surface-card p-4 sm:p-5">
      <h3 className="font-bold text-white text-sm">{title}</h3>
      {subtitle && <p className="text-zinc-500 text-xs mt-0.5">{subtitle}</p>}
      {rows.length === 0 ? <p className="text-zinc-600 text-xs mt-4">No data</p> : (
        <ul className="space-y-3 mt-4">
          {rows.map(r => (
            <li key={r.label}>
              <div className="flex justify-between gap-3 text-xs mb-1">
                <span className="text-zinc-300 truncate min-w-0">{r.label}</span>
                <span className="font-mono text-zinc-400 flex-shrink-0">{r.value}</span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-raised overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(r.pct, r.pct > 0 ? 2 : 0))}%`, background: color }} /></div>
              {r.sub && <p className="text-zinc-600 text-[10px] mt-0.5">{r.sub}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
