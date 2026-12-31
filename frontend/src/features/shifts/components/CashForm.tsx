import { useState } from 'react';
import { amountOf } from '../shift-input';

const KINDS: ReadonlyArray<'in' | 'out'> = ['out', 'in'];

interface Props {
  label: string;
  hint?: string;
  /** Ask for what the cash was for, and in or out. */
  moves?: boolean;
  submitLabel: string;
  onSubmit: (v: { amount: number; reason: string; kind: 'in' | 'out' }) => void;
}

/** One amount (the opening cash, the counted cash or a paid-in/out) with, where it matters, a reason. The approval PIN comes after. */
export default function CashForm({ label, hint, moves = false, submitLabel, onSubmit }: Props) {
  const [raw, setRaw] = useState('');
  const [reason, setReason] = useState('');
  const [kind, setKind] = useState<'in' | 'out'>('out');
  const amount = amountOf(raw);
  const ready = amount !== null && (!moves || (amount > 0 && reason.trim().length >= 3));
  return (
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (ready && amount !== null) onSubmit({ amount, reason: reason.trim(), kind }); }}>
      {moves && (
        <div className="flex gap-2" role="group" aria-label="Direction">
          {KINDS.map(k => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${kind === k ? 'border-brand-500 bg-brand-500/15 text-brand-400' : 'border-surface-border text-zinc-400'}`}>
              {k === 'out' ? 'Cash out' : 'Cash in'}
            </button>
          ))}
        </div>
      )}
      <div><label className="label" htmlFor="cash-amount">{label}</label>
        <input id="cash-amount" className="input" inputMode="decimal" autoFocus value={raw} onChange={e => setRaw(e.target.value)} />
        {hint && <p className="text-zinc-500 text-[11px] mt-1">{hint}</p>}</div>
      <div><label className="label" htmlFor="cash-reason">{moves ? 'What was it for?' : 'Note (optional)'}</label>
        <input id="cash-reason" className="input" maxLength={moves ? 200 : 300} value={reason} onChange={e => setReason(e.target.value)} placeholder={moves ? 'e.g. ice for the bar' : 'e.g. short on coins'} /></div>
      <button type="submit" className="btn btn-brand w-full" disabled={!ready}>{submitLabel}</button>
    </form>
  );
}
