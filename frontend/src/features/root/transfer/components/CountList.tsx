export interface CountRow { label: string; add: number; skip: number }

const chip = (on: boolean): string =>
  `px-2 py-0.5 rounded-full border ${on ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25' : 'bg-zinc-700/30 text-zinc-400 border-zinc-600/40'}`;

/** One line per kind of data: its name on the left, "N new" and "N kept" chips on the right. Never wraps awkwardly on a phone. */
export default function CountList({ rows, addLabel, skipLabel }: { rows: ReadonlyArray<CountRow>; addLabel: string; skipLabel: string }) {
  return (
    <ul className="rounded-lg border border-surface-border divide-y divide-surface-border/60 overflow-hidden">
      {rows.map(r => (
        <li key={r.label} className="flex items-center justify-between gap-3 px-3 py-2.5">
          <span className="text-sm text-zinc-200 min-w-0 truncate">{r.label}</span>
          <span className="flex items-center gap-1.5 flex-shrink-0 text-[11px] font-semibold whitespace-nowrap">
            <span className={chip(r.add > 0)}>{r.add} {addLabel}</span>
            <span className={chip(false)}>{r.skip} {skipLabel}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
