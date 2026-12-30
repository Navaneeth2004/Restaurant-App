import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useSettings } from 'state/settings/useSettings';
import HistoryFilters from 'features/reports/history/components/HistoryFilters';
import { useControl } from 'features/reports/control/hooks/useControl';
import ControlTable from './ControlTable';

/** Who did what: for each person, the money they took and what was cancelled, discounted, given free or changed. Nobody is flagged; the owner reads the numbers. */
export default function ControlTab() {
  const sym = useSettings().currency_symbol || '₹';
  const c = useControl();
  return (
    <div>
      <div className="mb-4">
        <h3 className="font-bold text-white text-sm">Control</h3>
        <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed max-w-2xl">
          For each person: bills they closed and the money taken, and what they cancelled, discounted or gave free, and who approved. &quot;Given away&quot; adds cancels,
          discounts, free bills and payments that were less than the bill, and shows it as a share of the money they took.
        </p>
      </div>
      <HistoryFilters from={c.draft.from} to={c.draft.to} error={c.rangeError} loading={c.loading} onFrom={c.setFrom} onTo={c.setTo} onSearch={c.search} onToday={c.today} />
      <ErrorNotice error={c.error} onRetry={c.reload} fallback="Could not load the control report" />
      {c.rows === null ? (c.loading && <PageSpinner />) : c.rows.length === 0 ? (
        <EmptyState title="Nothing in this period" hint="Bills, cancels and discounts will appear here, per person." />
      ) : (
        <>
          <ControlTable rows={c.rows} sym={sym} />
          <p className="text-zinc-600 text-[11px] mt-3 leading-relaxed">Orders from before names were recorded show as &quot;(not recorded)&quot;. Deleted bills are no longer counted as closed: see the Deleted tab.</p>
        </>
      )}
    </div>
  );
}
