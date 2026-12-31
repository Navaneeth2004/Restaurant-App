import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import type { MenuItem } from 'types/restaurant/catalog';
import { usePriceLists } from '../hooks/usePriceLists';
import ListBar from './ListBar';
import PriceGrid from './PriceGrid';
import TableLists from './TableLists';

interface Props { items: ReadonlyArray<MenuItem>; sym: string; onChanged: () => void; onClose: () => void }

const tab = (on: boolean): string => `px-3 py-1.5 text-xs font-semibold rounded-lg border ${on ? 'bg-surface-raised text-white border-zinc-600' : 'border-transparent text-zinc-500'}`;

/** The same menu at other prices: make a list (AC, non-AC ...), set what costs different on it, and say which tables and parcel orders use it. */
export default function PriceListsModal({ items, sym, onChanged, onClose }: Props) {
  const p = usePriceLists();
  const confirm = useConfirmAction();
  const [view, setView] = useState<'prices' | 'tables'>('prices');
  const [picked, setPicked] = useState<number | null>(null);
  const lists = p.data?.lists ?? [];
  const selected = lists.find(l => l.id === picked)?.id ?? lists[0]?.id ?? null;
  return (
    <Modal title="Price lists" onClose={onClose} sheet showClose className="max-w-2xl">
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
      <h3 className="font-bold text-white text-base pr-10">Price lists</h3>
      <p className="text-zinc-500 text-xs mt-0.5 mb-4">The same menu at other prices, for example AC and non-AC rooms. A list only holds the prices that differ; everything else costs its normal price. Parcel and delivery orders use one list too.</p>
      <ErrorNotice error={p.error} onRetry={p.reload} fallback="Could not load the price lists" />
      <ListBar lists={lists} selected={selected} busy={p.busy} onSelect={setPicked} onCreate={p.create} onRename={p.rename}
        onRemove={l => confirm.ask({ title: 'Delete price list', message: `Delete "${l.name}"? Tables and parcel orders on it go back to the normal prices.`, confirmLabel: 'Delete', danger: true, action: async () => { await p.remove(l); onChanged(); } })} />
      <div className="flex gap-1 mb-3">
        <button type="button" className={tab(view === 'prices')} onClick={() => setView('prices')}>Prices</button>
        <button type="button" className={tab(view === 'tables')} onClick={() => setView('tables')}>Which tables use which list</button>
      </div>
      {view === 'prices'
        ? (selected === null ? <p className="text-zinc-500 text-sm py-6 text-center">Add a list above to set its prices.</p> : <PriceGrid key={selected} listId={selected} items={items} sym={sym} onSaved={onChanged} />)
        : <TableLists lists={lists} tables={p.tables} parcel={p.data?.parcel_list ?? null} busy={p.busy} onTable={(t, id) => { void p.setTable(t, id).then(onChanged); }} onParcel={id => { void p.setParcel(id).then(onChanged); }} />}
    </Modal>
  );
}
