import { useCallback } from 'react';
import { ingredientHistory } from 'api/restaurant/inventory.api';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useAsync } from 'hooks/async/useAsync';
import { formatDateTime } from 'lib/format/local-time';
import type { Ingredient, StockMove } from 'types/restaurant/inventory';

interface Props { item: Ingredient; onClose: () => void }

const WHY: Record<StockMove['reason'], string> = { opening: 'Opening stock', purchase: 'Received', wastage: 'Wastage', stocktake: 'Stocktake', adjustment: 'Adjustment', sale: 'Sold', sale_return: 'Given back' };

/** Every change to one ingredient, newest first: what, how much, who and when. */
export default function HistoryModal({ item, onClose }: Props) {
  const load = useCallback((s: AbortSignal) => ingredientHistory(item.id, s), [item.id]);
  const h = useAsync(load);
  return (
    <Modal title={`${item.name} history`} className="max-w-lg" onClose={onClose} showClose>
      <h3 className="font-bold text-white text-base mb-3">{item.name}: history</h3>
      {h.loading && h.data === null && <PageSpinner />}
      <ErrorNotice error={h.error} onRetry={h.reload} fallback="Could not load the history" />
      {h.data && h.data.length === 0 && <p className="text-zinc-500 text-sm">Nothing recorded yet.</p>}
      <ul className="max-h-[55vh] overflow-y-auto divide-y divide-surface-border">
        {(h.data ?? []).map(m => (
          <li key={m.id} className="py-2 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-zinc-200">{WHY[m.reason]}{m.supplier ? ` · ${m.supplier}` : ''}{m.note && m.reason === 'wastage' ? ` · ${m.note}` : ''}</p>
              <p className="text-[11px] text-zinc-600">{formatDateTime(m.at)}{m.by ? ` · ${m.by}` : ''}</p>
            </div>
            <span className={`font-mono text-sm flex-shrink-0 ${m.quantity < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{m.quantity > 0 ? '+' : ''}{m.quantity} {item.unit}</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
