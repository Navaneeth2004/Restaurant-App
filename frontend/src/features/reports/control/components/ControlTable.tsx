import { formatMoney } from 'lib/format/money';
import type { ControlRow, CountValue } from 'types/office/reports';

const HEAD = 'px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 whitespace-nowrap';
const CELL = 'px-3 py-2.5 text-xs text-zinc-300 whitespace-nowrap';

/** "3 · ₹450.00", or a dash when there was none. */
const cv = (x: CountValue, sym: string): string => (x.count === 0 ? '—' : `${x.count} · ${formatMoney(x.value, sym)}`);
const n = (x: number): string => (x === 0 ? '—' : String(x));

/** One row per person: what they took, what was given away or changed, and how many approvals they gave. */
export default function ControlTable({ rows, sym }: { rows: ReadonlyArray<ControlRow>; sym: string }) {
  return (
    <div className="rounded-xl border border-surface-border bg-surface-card overflow-x-auto">
      <table className="w-full min-w-[860px] text-left">
        <thead><tr className="border-b border-surface-border">
          <th className={HEAD}>Person</th><th className={HEAD}>Bills closed</th><th className={HEAD}>Money taken</th><th className={HEAD}>Cancels</th>
          <th className={HEAD}>Discounts</th><th className={HEAD}>Free bills</th><th className={HEAD}>Paid less</th><th className={HEAD}>Edits</th>
          <th className={HEAD}>Deleted</th><th className={HEAD}>Reprints</th><th className={HEAD}>Approvals given</th><th className={HEAD}>Given away</th>
        </tr></thead>
        <tbody className="divide-y divide-surface-border/50">
          {rows.map(r => (
            <tr key={r.name}>
              <td className={`${CELL} text-white font-semibold`}>{r.name}</td>
              <td className={CELL}>{n(r.bills)}</td>
              <td className={`${CELL} font-mono`}>{r.taken > 0 ? formatMoney(r.taken, sym) : '—'}</td>
              <td className={CELL}>{cv(r.cancels, sym)}</td>
              <td className={CELL}>{cv(r.discounts, sym)}</td>
              <td className={CELL}>{cv(r.complimentary, sym)}</td>
              <td className={CELL}>{cv(r.short_payments, sym)}</td>
              <td className={CELL}>{n(r.edits)}</td>
              <td className={CELL}>{n(r.deletes)}</td>
              <td className={CELL}>{n(r.reprints)}</td>
              <td className={CELL}>{n(r.approvals)}</td>
              <td className={`${CELL} font-mono`}>
                {r.given_away > 0 ? <span className="text-amber-400">{formatMoney(r.given_away, sym)}{r.given_away_pct !== null ? ` · ${r.given_away_pct}%` : ''}</span> : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
