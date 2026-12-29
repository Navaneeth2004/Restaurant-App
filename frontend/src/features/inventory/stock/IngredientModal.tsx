import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import type { Ingredient, IngredientForm, Unit } from 'types/restaurant/inventory';
import { decimal } from '../format';

interface Props { item?: Ingredient; units: ReadonlyArray<Unit>; sym: string; busy: boolean; onSave: (f: IngredientForm) => void; onClose: () => void }

/** Add or edit an ingredient. Opening stock is asked only when adding. */
export default function IngredientModal({ item, units, sym, busy, onSave, onClose }: Props) {
  const [v, setV] = useState<IngredientForm>({
    name: item?.name ?? '', unit: item?.unit ?? 'kg', low_level: item ? String(item.low_level) : '', cost: item?.cost !== undefined ? String(item.cost) : '', opening: '',
  });
  const [problem, setProblem] = useState<string | null>(null);
  const set = (k: keyof IngredientForm, val: string): void => { setV(p => ({ ...p, [k]: val })); setProblem(null); };
  const submit = (): void => {
    if (!v.name.trim()) { setProblem('Please enter a name.'); return; }
    onSave(v);
  };
  return (
    <Modal title={item ? 'Edit ingredient' : 'Add ingredient'} className="max-w-md" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); submit(); }} className="space-y-3">
        <h3 className="font-bold text-white text-base">{item ? 'Edit ingredient' : 'Add ingredient'}</h3>
        <div><label className="label" htmlFor="ing-name">Name</label><input id="ing-name" className="input" maxLength={60} placeholder="Chicken" value={v.name} onChange={e => set('name', e.target.value)} autoFocus /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="ing-unit">Unit</label>
            <select id="ing-unit" className="input" value={v.unit} onChange={e => set('unit', e.target.value)}>{units.map(u => <option key={u} value={u}>{u}</option>)}</select></div>
          <div><label className="label" htmlFor="ing-low">Low when at or below</label><input id="ing-low" className="input" inputMode="decimal" placeholder="0" value={v.low_level} onChange={e => set('low_level', decimal(e.target.value))} /></div>
          <div><label className="label" htmlFor="ing-cost">Cost per {v.unit} ({sym})</label><input id="ing-cost" className="input" inputMode="decimal" placeholder="0" value={v.cost} onChange={e => set('cost', decimal(e.target.value))} /></div>
          {!item && <div><label className="label" htmlFor="ing-open">Stock now ({v.unit})</label><input id="ing-open" className="input" inputMode="decimal" placeholder="0" value={v.opening} onChange={e => set('opening', decimal(e.target.value))} /></div>}
        </div>
        {item && <p className="text-zinc-600 text-[10px]">The unit can only change while there is no stock. To correct the amount use Stocktake.</p>}
        {problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy}>{busy ? <Spinner /> : item ? 'Save' : 'Add'}</button>
        </div>
      </form>
    </Modal>
  );
}
