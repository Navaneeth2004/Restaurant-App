import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import type { Ingredient } from 'types/restaurant/inventory';
import { decimal, qty } from '../format';

interface Props { ingredients: ReadonlyArray<Ingredient>; start?: Ingredient; busy: boolean; onSave: (id: number, quantity: string, reason: string) => void; onClose: () => void }

const REASONS = ['Spoiled', 'Spilled', 'Expired', 'Staff meal', 'Other'];

/** Stock thrown away or used up outside a sale. */
export default function WastageModal({ ingredients, start, busy, onSave, onClose }: Props) {
  const [id, setId] = useState(start ? String(start.id) : '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState(REASONS[0]);
  const [problem, setProblem] = useState<string | null>(null);
  const picked = ingredients.find(i => String(i.id) === id);
  const submit = (): void => {
    if (!picked || !(Number(amount) > 0)) { setProblem('Choose an ingredient and an amount above 0.'); return; }
    onSave(picked.id, amount, reason);
  };
  return (
    <Modal title="Record wastage" className="max-w-md" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); submit(); }} className="space-y-3">
        <h3 className="font-bold text-white text-base">Record wastage</h3>
        <div><label className="label" htmlFor="ws-ing">Ingredient</label>
          <select id="ws-ing" className="input" value={id} onChange={e => { setId(e.target.value); setProblem(null); }}>
            <option value="">Choose…</option>{ingredients.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
          {picked && <p className="text-zinc-600 text-[10px] mt-1">In stock: {qty(picked.stock, picked.unit)}</p>}</div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="ws-qty">Amount{picked ? ` (${picked.unit})` : ''}</label><input id="ws-qty" className="input" inputMode="decimal" value={amount} onChange={e => { setAmount(decimal(e.target.value)); setProblem(null); }} /></div>
          <div><label className="label" htmlFor="ws-why">Reason</label><select id="ws-why" className="input" value={reason} onChange={e => setReason(e.target.value)}>{REASONS.map(r => <option key={r}>{r}</option>)}</select></div>
        </div>
        {problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy}>{busy ? <Spinner /> : 'Record'}</button>
        </div>
      </form>
    </Modal>
  );
}
