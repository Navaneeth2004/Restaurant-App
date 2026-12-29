import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import type { Count, Ingredient } from 'types/restaurant/inventory';
import { decimal } from '../format';

interface Props { ingredients: ReadonlyArray<Ingredient>; busy: boolean; onSave: (counts: Count[]) => void; onClose: () => void }

/** Type what is really on the shelf. Only rows you fill in are corrected; the difference is recorded. */
export default function StocktakeModal({ ingredients, busy, onSave, onClose }: Props) {
  const [counted, setCounted] = useState<Record<number, string>>({});
  const entries = Object.entries(counted).filter(([, v]) => v !== '');
  return (
    <Modal title="Stocktake" className="max-w-lg" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onSave(entries.map(([id, v]) => ({ ingredient_id: Number(id), counted: v }))); }} className="space-y-3">
        <h3 className="font-bold text-white text-base">Stocktake</h3>
        <p className="text-zinc-500 text-xs">Count what is on the shelf and type it in. Leave a row empty to keep it as it is.</p>
        <div className="max-h-[50vh] overflow-y-auto space-y-2 pr-1">
          {ingredients.map(i => (
            <div key={i.id} className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3 items-center">
              <label htmlFor={`st-${i.id}`} className="min-w-0"><span className="block text-sm text-zinc-200 truncate">{i.name}</span><span className="block text-[11px] text-zinc-600">App says {i.stock} {i.unit}</span></label>
              <input id={`st-${i.id}`} className="input" inputMode="decimal" placeholder={i.unit} value={counted[i.id] ?? ''} onChange={e => setCounted(c => ({ ...c, [i.id]: decimal(e.target.value) }))} />
            </div>
          ))}
        </div>
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy || entries.length === 0}>{busy ? <Spinner /> : `Save counts (${entries.length})`}</button>
        </div>
      </form>
    </Modal>
  );
}
