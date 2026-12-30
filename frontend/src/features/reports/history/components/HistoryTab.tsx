import PageBar from 'components/layout/PageBar';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { usePaging } from 'hooks/browser/usePaging';
import { useState } from 'react';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { useReadOnly } from 'state/device/useReadOnly';
import { useSettings } from 'state/settings/useSettings';
import LateBillModal from 'features/reports/late/components/LateBillModal';
import { useHistory } from '../hooks/useHistory';
import VisitRow from '../visit/VisitRow';
import HistoryFilters from './HistoryFilters';
import ResultsBar from './ResultsBar';

const PER_PAGE = 20;

export default function HistoryTab() {
  const sym = useSettings().currency_symbol || '₹';
  const h = useHistory();
  const { isOn } = useFeatures();
  const readOnly = useReadOnly();
  const [adding, setAdding] = useState(false);
  const { from, to } = h.appliedRange;
  const searching = h.search.trim().length > 0;
  const paged = usePaging(h.shown, PER_PAGE, `${h.search}|${from}|${to}`);

  return (
    <div>
      {isOn(FEATURE.lateBill) && (
        <div className="mb-3 flex justify-end">
          <button type="button" className="btn btn-sm" disabled={readOnly} onClick={() => setAdding(true)}>Add missed bill</button>
        </div>
      )}
      {adding && <LateBillModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); h.reload(); }} />}
      <HistoryFilters from={h.draft.from} to={h.draft.to} error={h.rangeError} loading={h.loading}
        onFrom={v => h.setDraft(d => ({ ...d, from: v }))} onTo={v => h.setDraft(d => ({ ...d, to: v }))} onSearch={h.apply} onToday={h.today} />
      <ErrorNotice error={h.error} onRetry={h.reload} fallback="Could not load the history" />
      {h.more && (
        <div role="status" className="mb-4 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-400 text-xs flex items-center gap-3">
          <span className="flex-1">Showing the newest {h.visits.length} visits of this range. Older orders are still to load, so totals here are not the whole range yet.</span>
          <button type="button" className="btn btn-sm" disabled={h.loadingOlder} onClick={() => void h.loadOlder()}>{h.loadingOlder ? 'Loading…' : 'Load older'}</button>
        </div>
      )}
      <ResultsBar search={h.search} onSearch={h.setSearch} count={h.shown.length} of={h.visits.length} total={h.total} sym={sym} rangeLabel={from === to ? from : `${from} – ${to}`} />

      {!h.loaded && h.loading ? <PageSpinner /> : h.shown.length === 0 ? (
        h.loaded && <EmptyState title={searching ? 'No matching visits' : 'No orders found'} hint={searching ? 'Try a different name, phone, GSTIN, item, or amount' : 'No orders in this date range'} />
      ) : (
        <div className={`space-y-2 ${h.loading ? 'opacity-60' : ''}`} aria-busy={h.loading}>
          <p className="px-1 mb-3 text-zinc-600 text-xs">Tap any visit to expand. Expand to edit payment or print the bill.</p>
          {paged.slice.map(v => <VisitRow key={v.key} visit={v} sym={sym} onChanged={h.reload} />)}
          {paged.total > PER_PAGE && <div className="pt-2"><PageBar label="History pages" page={paged.page} pages={paged.pages} total={paged.total} perPage={PER_PAGE} onPage={paged.setPage} /></div>}
        </div>
      )}
    </div>
  );
}
