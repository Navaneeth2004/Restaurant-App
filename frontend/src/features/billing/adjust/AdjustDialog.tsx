import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import { COMP_CATEGORIES, COMP_LABEL } from 'lib/orders/bill/bill-events';
import type { BillAdjustInput, CompCategory } from 'types/restaurant/orders';

export type AdjustKind = 'discount' | 'complimentary' | 'charges';
/** What the admin asked for, before the PIN: the server needs the PIN and a reason with it. */
export type AdjustChange = Omit<BillAdjustInput, 'pin' | 'order_type'>;
interface Props { kind: AdjustKind; sym: string; onSubmit: (change: AdjustChange) => void; onCancel: () => void }

const TITLE: Record<AdjustKind, string> = { discount: 'Give a discount', complimentary: 'Make this bill complimentary', charges: 'Waive the charges' };
const NOTE: Record<AdjustKind, string> = {
  discount: 'Comes off the items before tax, and is saved in the bill log.',
  complimentary: 'Nothing is charged. No invoice number is used, and the bill stays out of the GST returns.',
  charges: 'Packing, service and delivery charges are removed from this bill.',
};

/** Collects what is being changed and why; the PIN is asked next. */
export default function AdjustDialog({ kind, sym, onSubmit, onCancel }: Props) {
  const [type, setType] = useState<'percent' | 'amount'>('percent');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState<CompCategory>('owner');
  const [reason, setReason] = useState('');
  const amount = Number.parseFloat(value);
  const valid = reason.trim().length >= 3 && (kind !== 'discount' || (amount > 0 && (type === 'amount' || amount <= 100)));
  const submit = (): void => {
    const base = { reason: reason.trim() };
    if (kind === 'discount') onSubmit({ ...base, discount: { type, value: amount } });
    else if (kind === 'complimentary') onSubmit({ ...base, complimentary: { category } });
    else onSubmit({ ...base, waive_charges: true });
  };
  return (
    <Modal title={TITLE[kind]} onClose={onCancel} z={70} className="max-w-sm">
      <h3 className="font-bold text-white text-base leading-tight">{TITLE[kind]}</h3>
      <p className="text-zinc-400 text-sm leading-relaxed mt-1.5">{NOTE[kind]}</p>
      <div className="mt-4 space-y-4">
        {kind === 'discount' && (
          <div className="grid grid-cols-[9rem_1fr] gap-3">
            <div><label className="label" htmlFor="adjust-type">Type</label>
              <select id="adjust-type" className="input w-full" value={type} onChange={e => setType(e.target.value === 'amount' ? 'amount' : 'percent')}>
                <option value="percent">Percent %</option><option value="amount">Amount {sym}</option>
              </select></div>
            <div><label className="label" htmlFor="adjust-value">{type === 'percent' ? 'Percent off' : `Amount off (${sym})`}</label>
              <input id="adjust-value" className="input w-full" type="number" inputMode="decimal" min="0" step="0.01" placeholder={type === 'percent' ? 'e.g. 10' : 'e.g. 50'}
                value={value} onChange={e => setValue(e.target.value)} /></div>
          </div>
        )}
        {kind === 'complimentary' && (
          <div><label className="label" htmlFor="adjust-why">Why is it complimentary?</label>
            <select id="adjust-why" className="input w-full" value={category} onChange={e => setCategory(COMP_CATEGORIES.find(c => c === e.target.value) ?? 'owner')}>
              {COMP_CATEGORIES.map(c => <option key={c} value={c}>{COMP_LABEL[c]}</option>)}
            </select></div>
        )}
        <div><label className="label" htmlFor="adjust-reason">Reason <span className="normal-case tracking-normal font-normal text-zinc-500">(at least 3 letters)</span></label>
          <textarea id="adjust-reason" className="input w-full resize-none" rows={3} maxLength={200} value={reason} onChange={e => setReason(e.target.value)} /></div>
      </div>
      <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200/90">The PIN of an admin or a supervisor is asked next.</p>
      <div className="flex gap-2 mt-4">
        <button type="button" className="btn flex-1 text-sm" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-brand flex-1 text-sm" disabled={!valid} onClick={submit}>Continue</button>
      </div>
    </Modal>
  );
}
