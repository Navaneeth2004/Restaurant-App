import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import type { Ingredient, ReceiveLine } from 'types/restaurant/inventory';
import { decimal } from '../format';

interface Props { ingredients: ReadonlyArray<Ingredient>; sym: string; showCost: boolean; busy: boolean; onSave: (lines: ReceiveLine[], supplier: string) => void; onClose: () => void }
interface Row { id: string; quantity: string; cost: string }

const blank = (): Row => ({ id: '', quantity: '', cost: '' });

/** A delivery: one row per ingredient received, with the price paid if known (it becomes the current cost). */
export default function ReceiveModal({ ingredients, sym, showCost, busy, onSave, onClose }: Props) {
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [supplier, setSupplier] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const change = (i: number, patch: Partial<Row>): void => { setRows(r => r.map((x, k) => (k === i ? { ...x, ...patch } : x))); setProblem(null); };
  const unitOf = (id: string): string => ingredients.find(x => String(x.id) === id)?.unit ?? '';
  const submit = (): void => {
    const filled = rows.filter(r => r.id || r.quantity);
    if (!filled.length || filled.some(r => !r.id || !(Number(r.quantity) > 0))) { setProblem('Choose an ingredient and an amount above 0 on every row.'); return; }
    onSave(filled.map(r => ({ ingredient_id: Number(r.id), quantity: r.quantity, cost: r.cost })), supplier);
  };
  return (
    <Modal title="Receive stock" className="max-w-xl" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); submit(); }} className="space-y-3">
        <h3 className="font-bold text-white text-base">Receive stock</h3>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className={`grid ${showCost ? 'grid-cols-[minmax(0,1fr)_6rem_6rem]' : 'grid-cols-[minmax(0,1fr)_7rem]'} gap-2 items-end`}>
              <div><label className="label" htmlFor={`rc-ing-${i}`}>{i === 0 ? 'Ingredient' : <span className="sr-only">Ingredient</span>}</label>
                <select id={`rc-ing-${i}`} className="input" value={r.id} onChange={e => change(i, { id: e.target.value })}>
                  <option value="">Choose…</option>{ingredients.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div><label className="label" htmlFor={`rc-qty-${i}`}>{i === 0 ? `Amount${unitOf(r.id) ? ` (${unitOf(r.id)})` : ''}` : <span className="sr-only">Amount</span>}</label>
                <input id={`rc-qty-${i}`} className="input" inputMode="decimal" value={r.quantity} onChange={e => change(i, { quantity: decimal(e.target.value) })} /></div>
              {showCost && <div><label className="label" htmlFor={`rc-cost-${i}`}>{i === 0 ? `Cost (${sym})` : <span className="sr-only">Cost</span>}</label>
                <input id={`rc-cost-${i}`} className="input" inputMode="decimal" placeholder="Optional" value={r.cost} onChange={e => change(i, { cost: decimal(e.target.value) })} /></div>}
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setRows(r => [...r, blank()])}>+ Add another</button>
        <div><label className="label" htmlFor="rc-sup">Supplier (optional)</label><input id="rc-sup" className="input" maxLength={60} value={supplier} onChange={e => setSupplier(e.target.value)} /></div>
        {problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy}>{busy ? <Spinner /> : 'Add to stock'}</button>
        </div>
      </form>
    </Modal>
  );
}
