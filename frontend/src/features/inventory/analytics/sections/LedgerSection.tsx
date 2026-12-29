import { useCallback, useState } from 'react';
import { inventoryLedger, Period } from 'api/restaurant/inventory-analytics.api';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useAsync } from 'hooks/async/useAsync';
import { formatDateTime } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import type { LedgerFilter, StockLine } from 'types/restaurant/inventory-analytics';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

const REASONS: ReadonlyArray<readonly [string, string]> = [['', 'All types'], ['purchase', 'Received'], ['wastage', 'Wastage'], ['stocktake', 'Stocktake'], ['opening', 'Opening stock']];
const START: LedgerFilter = { ingredient_id: '', reason: '', by: '', page: 1 };

/** Every change to stock in the period, filterable: the full audit trail. */
export default function LedgerSection({ period, stock, sym }: { period: Period; stock: ReadonlyArray<StockLine>; sym: string }) {
  const [f, setF] = useState<LedgerFilter>(START);
  const load = useCallback((s: AbortSignal) => inventoryLedger(period, f, s), [period, f]);
  const l = useAsync(load);
  const set = (patch: Partial<LedgerFilter>): void => setF(p => ({ ...p, page: 1, ...patch }));
  const pages = l.data ? Math.max(1, Math.ceil(l.data.total / l.data.page_size)) : 1;
  return (
    <Panel title="Ledger" sub={l.data ? `${l.data.total} change${l.data.total === 1 ? '' : 's'}` : undefined}>
      <div className="flex flex-wrap gap-2 mb-3">
        <select aria-label="Ingredient" className="input !w-auto" value={f.ingredient_id} onChange={e => set({ ingredient_id: e.target.value })}>
          <option value="">All ingredients</option>{stock.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <select aria-label="Type" className="input !w-auto" value={f.reason} onChange={e => set({ reason: e.target.value })}>{REASONS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <input aria-label="Recorded by" className="input !w-auto" placeholder="Recorded by (exact name)" value={f.by} onChange={e => set({ by: e.target.value })} />
      </div>
      <ErrorNotice error={l.error} onRetry={l.reload} fallback="Could not load the ledger" />
      {l.data && l.data.rows.length === 0 && <Empty text="Nothing matches." />}
      {l.data && l.data.rows.length > 0 && (
        <Table rows={l.data.rows} rowKey={r => String(r.id)} cols={[
          { head: 'When', cell: r => formatDateTime(r.at) }, { head: 'Ingredient', cell: r => r.name }, { head: 'Type', cell: r => r.reason },
          { head: 'Amount', cell: r => <span className={r.quantity < 0 ? 'text-red-400' : 'text-emerald-400'}>{r.quantity > 0 ? '+' : ''}{r.quantity} {r.unit}</span>, right: true },
          { head: 'Value', cell: r => formatMoney(r.value, sym), right: true }, { head: 'By', cell: r => r.by || '—' }, { head: 'Note', cell: r => r.note || r.supplier || '' },
        ]} />)}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-3 text-xs text-zinc-400">
          <button type="button" className="btn btn-sm" disabled={f.page <= 1} onClick={() => setF(p => ({ ...p, page: p.page - 1 }))}>Newer</button>
          <span>Page {f.page} of {pages}</span>
          <button type="button" className="btn btn-sm" disabled={f.page >= pages} onClick={() => setF(p => ({ ...p, page: p.page + 1 }))}>Older</button>
        </div>)}
    </Panel>
  );
}
