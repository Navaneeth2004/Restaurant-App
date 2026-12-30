import PageBar from 'components/layout/PageBar';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { usePaging } from 'hooks/browser/usePaging';
import { formatMoney } from 'lib/format/money';
import { useSettings } from 'state/settings/useSettings';
import type { DeletedRecord } from 'types/restaurant/orders';
import { useDeleted } from '../hooks/useDeleted';
import DeletedRow from './DeletedRow';

const PER_PAGE = 20;
const NONE: DeletedRecord[] = [];

export default function DeletedTab() {
  const sym = useSettings().currency_symbol || '₹';
  const d = useDeleted();
  const paged = usePaging(d.rows ?? NONE, PER_PAGE, '');
  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="font-bold text-white text-sm">Deleted Records</h3>
          <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed max-w-xl">Every visit deleted from History is logged here with what it contained, its invoice number, when it was deleted, by which admin and why. Nothing here can be removed.</p>
        </div>
        <button type="button" onClick={d.reload} className="btn btn-sm flex-shrink-0" disabled={d.loading}>Refresh</button>
      </div>
      <ErrorNotice error={d.error} onRetry={d.reload} fallback="Could not load the deleted-records log" />
      {d.rows === null ? (d.loading && <PageSpinner />) : d.rows.length === 0 ? (
        <EmptyState icon="trash" title="Nothing has been deleted" hint="Deleted visits will appear here." />
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center text-xs font-semibold text-zinc-300 bg-surface-raised border border-surface-border px-2.5 py-1 rounded-full">{d.rows.length} deleted</span>
            <span className="inline-flex items-center text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/25 px-2.5 py-1 rounded-full font-mono">{formatMoney(d.totalRemoved, sym)} removed</span>
          </div>
          <div className="space-y-2">{paged.slice.map(r => <DeletedRow key={r.id} record={r} sym={sym} />)}</div>
          {paged.total > PER_PAGE && <div className="pt-3"><PageBar label="Deleted record pages" page={paged.page} pages={paged.pages} total={paged.total} perPage={PER_PAGE} onPage={paged.setPage} /></div>}
        </>
      )}
    </div>
  );
}
