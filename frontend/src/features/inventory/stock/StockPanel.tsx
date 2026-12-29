import { useState } from 'react';
import { createIngredient, receiveStock, recordWastage, removeIngredient, submitStocktake, updateIngredient } from 'api/restaurant/inventory.api';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { useSettings } from 'state/settings/useSettings';
import type { Ingredient } from 'types/restaurant/inventory';
import { useInventory } from '../hooks/useInventory';
import HistoryModal from './HistoryModal';
import IngredientModal from './IngredientModal';
import ReceiveModal from './ReceiveModal';
import StockRow from './StockRow';
import StocktakeModal from './StocktakeModal';
import WastageModal from './WastageModal';

type Dialog = { kind: 'edit'; item?: Ingredient } | { kind: 'receive' } | { kind: 'waste'; item?: Ingredient } | { kind: 'count' } | { kind: 'history'; item: Ingredient } | null;

export default function StockPanel() {
  const inv = useInventory();
  const sym = useSettings().currency_symbol || '₹';
  const confirm = useConfirmAction();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const shown = inv.ingredients.filter(i => (!lowOnly || i.low) && i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const done = (ok: boolean): void => { if (ok) setDialog(null); };
  const ask = (i: Ingredient): void => confirm.ask({
    title: 'Remove ingredient', message: `Remove "${i.name}" from the list? Its history is kept.`, confirmLabel: 'Remove', danger: true,
    action: async () => { await inv.mutate(() => removeIngredient(i.id), 'Removed', 'Could not remove it'); },
  });
  const has = inv.ingredients.length > 0;

  return (
    <div>
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
      <div>
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Search ingredients" className="input !w-auto flex-1 min-w-[10rem] max-w-xs" placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} />
            <button type="button" aria-pressed={lowOnly} className={`btn btn-sm ${lowOnly ? 'btn-brand' : ''}`} onClick={() => setLowOnly(v => !v)}>Low only{inv.lowCount > 0 ? ` (${inv.lowCount})` : ''}</button>
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <button type="button" className="btn btn-sm" disabled={!has} onClick={() => setDialog({ kind: 'count' })}>Stocktake</button>
              <button type="button" className="btn btn-sm" disabled={!has} onClick={() => setDialog({ kind: 'waste' })}>Wastage</button>
              <button type="button" className="btn btn-sm" disabled={!has} onClick={() => setDialog({ kind: 'receive' })}>Receive stock</button>
              {inv.canManage && <button type="button" className="btn btn-brand btn-sm" onClick={() => setDialog({ kind: 'edit' })}>+ Ingredient</button>}
            </div>
          </div>
          {inv.loading && <PageSpinner />}
          <ErrorNotice error={inv.error} onRetry={inv.reload} fallback="Could not load the stock" />
          {!inv.loading && !inv.error && !has && <EmptyState icon="cart" title="No ingredients yet" hint="Add what you keep in the store, then record deliveries as they arrive." />}
          {shown.length > 0 && (
            <ul className="rounded-xl border border-surface-border bg-surface-card overflow-hidden">
              {shown.map(i => <StockRow key={i.id} item={i} canManage={inv.canManage} onHistory={x => setDialog({ kind: 'history', item: x })} onWaste={x => setDialog({ kind: 'waste', item: x })} onEdit={x => setDialog({ kind: 'edit', item: x })} onDelete={ask} />)}
            </ul>)}
          {has && shown.length === 0 && <p className="text-zinc-500 text-sm py-6 text-center">Nothing matches.</p>}
        </div>
      </div>
      {dialog?.kind === 'edit' && <IngredientModal item={dialog.item} units={inv.units} sym={sym} busy={inv.busy} onClose={() => setDialog(null)}
        onSave={f => { const it = dialog.item; void inv.mutate(() => (it ? updateIngredient(it.id, f) : createIngredient(f)), it ? 'Saved' : 'Added', 'Could not save').then(done); }} />}
      {dialog?.kind === 'receive' && <ReceiveModal ingredients={inv.ingredients} sym={sym} showCost={inv.canManage} busy={inv.busy} onClose={() => setDialog(null)}
        onSave={(lines, sup) => { void inv.mutate(() => receiveStock(lines, sup), 'Stock added', 'Could not record the delivery').then(done); }} />}
      {dialog?.kind === 'waste' && <WastageModal ingredients={inv.ingredients} start={dialog.item} busy={inv.busy} onClose={() => setDialog(null)}
        onSave={(id, n, why) => { void inv.mutate(() => recordWastage(id, n, why), 'Wastage recorded', 'Could not record it').then(done); }} />}
      {dialog?.kind === 'count' && <StocktakeModal ingredients={inv.ingredients} busy={inv.busy} onClose={() => setDialog(null)}
        onSave={counts => { void inv.mutate(() => submitStocktake(counts), 'Stock corrected', 'Could not save the counts').then(done); }} />}
      {dialog?.kind === 'history' && <HistoryModal item={dialog.item} onClose={() => setDialog(null)} />}
    </div>
  );
}
