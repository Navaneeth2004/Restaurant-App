import { elapsedLabel, minutesSince } from 'lib/format/local-time';
import type { LineStatus, PassTable, TableState } from './pass-tables';

const BANNER: Record<TableState, { label: string; cls: string } | null> = {
  'all-ready': { label: 'All ready: send it out', cls: 'bg-emerald-500 text-emerald-950' },
  almost: { label: 'One dish still cooking', cls: 'bg-amber-400 text-amber-950' },
  cooking: null,
  held: { label: 'Waiting to be fired', cls: 'bg-zinc-600 text-zinc-100' },
};
const DOT: Record<LineStatus, string> = { ready: 'bg-emerald-400', cooking: 'bg-amber-400', held: 'bg-zinc-500' };
const WORD: Record<LineStatus, string> = { ready: 'Ready', cooking: 'Cooking', held: 'Held' };

export default function PassCard({ table, nowMs }: { table: PassTable; nowMs: number }) {
  const banner = BANNER[table.state];
  const ring = table.state === 'all-ready' ? 'border-emerald-500/60' : table.state === 'almost' ? 'border-amber-400/60' : 'border-surface-border';
  return (
    <section aria-label={`Table ${table.tableId}`} className={`rounded-xl border overflow-hidden bg-surface-card ${ring}`}>
      <header className="px-4 py-3 flex items-center justify-between border-b border-surface-border">
        <span className="font-mono font-bold text-white text-2xl leading-none">{table.tableId}</span>
        <span className="text-xs font-mono text-zinc-400">{elapsedLabel(minutesSince(table.since, nowMs))} · {table.ready}/{table.ready + table.cooking + table.held} ready</span>
      </header>
      {banner && <p className={`px-4 py-1.5 text-xs font-bold ${banner.cls}`}>{banner.label}</p>}
      <ul className="px-4 py-3 space-y-2">
        {table.lines.map(l => (
          <li key={l.key} className="flex items-center gap-2.5 text-sm">
            <span aria-hidden className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${DOT[l.status]}`} />
            <span className="flex-1 min-w-0 text-white truncate">{l.label}</span>
            <span className="text-[11px] text-zinc-500 flex-shrink-0">{l.kitchen}</span>
            <span className="text-[11px] font-semibold text-zinc-300 w-14 text-right flex-shrink-0">{WORD[l.status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
