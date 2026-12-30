import { useState } from 'react';
import ChoicePills from 'components/ui/base/ChoicePills';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useSettings } from 'state/settings/useSettings';
import { isAlert } from 'lib/orders/bill/bill-events';
import BillEventLine from 'features/reports/components/BillEventLine';
import { useChanges } from 'features/reports/changes/hooks/useChanges';

const FILTERS = [{ value: 'attention', label: 'Needs a look' }, { value: 'all', label: 'Everything' }];

export default function ChangesTab() {
  const sym = useSettings().currency_symbol || '₹';
  const c = useChanges();
  const [filter, setFilter] = useState('attention');
  const shown = (c.rows ?? []).filter(e => filter === 'all' || isAlert(e.kind));
  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="font-bold text-white text-sm">Bill changes</h3>
          <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed max-w-xl">Every payment edit, deleted visit, missed bill, reprint, cancel after the bill was printed, and payment that was less than the bill is written here with who did it and why. This list is permanent and read-only.</p>
        </div>
        <button type="button" onClick={c.reload} className="btn btn-sm flex-shrink-0" disabled={c.loading}>Refresh</button>
      </div>
      <div className="mb-3"><ChoicePills label="Show" options={FILTERS} value={filter} onChange={setFilter} /></div>
      <ErrorNotice error={c.error} onRetry={c.reload} fallback="Could not load the bill changes" />
      {c.rows === null ? (c.loading && <PageSpinner />) : shown.length === 0 ? (
        <EmptyState title="Nothing to show" hint="Changes to bills will appear here." />
      ) : (
        <ul className="rounded-xl border border-surface-border bg-surface-card px-4 py-3 divide-y divide-surface-border/50">
          {shown.map(e => <BillEventLine key={e.id} event={e} sym={sym} showWhere />)}
        </ul>
      )}
    </div>
  );
}
