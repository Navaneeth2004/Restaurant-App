import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { formatDateTime } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import { useSettings } from 'state/settings/useSettings';
import { useShifts } from '../hooks/useShifts';

const HEAD = 'px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 whitespace-nowrap';
const CELL = 'px-3 py-2.5 text-xs text-zinc-300 whitespace-nowrap';

/** Every cash shift: who opened and closed it, the float, what the drawer should have held, what was counted and the difference. */
export default function ShiftsTab() {
  const sym = useSettings().currency_symbol || '₹';
  const s = useShifts();
  const money = (v: number | null): string => (v === null ? '—' : formatMoney(v, sym));
  return (
    <div>
      <div className="mb-4">
        <h3 className="font-bold text-white text-sm">Shifts</h3>
        <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed max-w-2xl">
          The drawer should hold the opening cash + cash taken for bills + cash put in - cash taken out. A difference means the count did not match.
          The latest 200 shifts are shown.
        </p>
      </div>
      <ErrorNotice error={s.error} onRetry={s.reload} fallback="Could not load the shifts" />
      {!s.rows ? (s.loading && <PageSpinner />) : s.rows.length === 0 ? (
        <EmptyState title="No shifts yet" hint="Open a shift from the Waiter screen to start counting the drawer." />
      ) : (
        <div className="rounded-xl border border-surface-border bg-surface-card overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead><tr className="border-b border-surface-border">
              <th className={HEAD}>Opened</th><th className={HEAD}>Closed</th><th className={HEAD}>Opening</th><th className={HEAD}>Cash sales</th>
              <th className={HEAD}>In / out</th><th className={HEAD}>Expected</th><th className={HEAD}>Counted</th><th className={HEAD}>Difference</th>
            </tr></thead>
            <tbody className="divide-y divide-surface-border/50">
              {s.rows.map(r => (
                <tr key={r.id}>
                  <td className={CELL}>{formatDateTime(r.opened_at)}<span className="block text-zinc-500">{r.opened_by ?? '—'}</span></td>
                  <td className={CELL}>{r.closed_at ? formatDateTime(r.closed_at) : <span className="text-emerald-400">Open now</span>}<span className="block text-zinc-500">{r.closed_by ?? ''}</span></td>
                  <td className={`${CELL} font-mono`}>{money(r.opening_float)}</td>
                  <td className={`${CELL} font-mono`}>{money(r.cash_sales)}</td>
                  <td className={`${CELL} font-mono`}>+{money(r.paid_in ?? 0)} / −{money(r.paid_out ?? 0)}
                    {!!r.khata_cash && <span className="block text-zinc-500">Accounts +{money(r.khata_cash)}</span>}
                    {!!r.cash_refunds && <span className="block text-zinc-500">Refunds −{money(r.cash_refunds)}</span>}</td>
                  <td className={`${CELL} font-mono`}>{money(r.expected_cash)}</td>
                  <td className={`${CELL} font-mono`}>{money(r.counted_cash)}</td>
                  <td className={`${CELL} font-mono ${r.difference !== null && Math.abs(r.difference) >= 0.01 ? 'text-amber-400' : ''}`}>
                    {r.difference === null ? '—' : Math.abs(r.difference) < 0.01 ? 'None' : `${r.difference > 0 ? '+' : '−'}${formatMoney(Math.abs(r.difference), sym)}`}
                    {r.note && <span className="block text-zinc-500 font-sans">{r.note}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
