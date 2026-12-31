import { useState } from 'react';
import { checkApprover } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import Modal from 'components/ui/base/Modal';
import { formatMoney } from 'lib/format/money';
import { formatTime } from 'lib/format/local-time';
import { useQueue } from 'features/offline/hooks/useQueue';
import { useSettings } from 'state/settings/useSettings';
import type { Shift } from 'types/cash/shifts';
import { useShiftActions } from '../hooks/useShiftActions';
import CashForm from './CashForm';

type Mode = 'home' | 'move' | 'close';
interface Pending { title: string; go: (pin: string) => Promise<Shift | null> }

interface Props { shift: Shift | null; onClose: () => void; onChanged: () => void }

/** Open the drawer for the day, record cash going in or out, and close it with a count. Each change is approved with an admin's or a supervisor's PIN. */
export default function ShiftDialog({ shift, onClose, onChanged }: Props) {
  const sym = useSettings().currency_symbol || '₹';
  const [mode, setMode] = useState<Mode>('home');
  const [pending, setPending] = useState<Pending | null>(null);
  const [result, setResult] = useState<Shift | null>(null);
  const a = useShiftActions(onChanged);
  const waiting = useQueue().filter(i => i.kind === 'close').length;

  if (pending) {
    return <PinModal title={pending.title} subtitle="An admin or a supervisor approves this with their PIN" verify={checkApprover}
      onSuccess={pin => { const p = pending; setPending(null); void p.go(pin).then(s => { if (s?.closed_at) setResult(s); else if (s) setMode('home'); }); }} onCancel={() => setPending(null)} />;
  }
  if (result) {
    const diff = result.difference ?? 0;
    return (
      <Modal title="Shift closed" onClose={onClose} className="max-w-sm" showClose>
        <dl className="text-sm space-y-1.5">
          <div className="flex justify-between"><dt className="text-zinc-400">Expected in the drawer</dt><dd className="font-mono text-white">{formatMoney(result.expected_cash ?? 0, sym)}</dd></div>
          <div className="flex justify-between"><dt className="text-zinc-400">Counted</dt><dd className="font-mono text-white">{formatMoney(result.counted_cash ?? 0, sym)}</dd></div>
          <div className="flex justify-between font-bold"><dt className="text-zinc-300">Difference</dt>
            <dd className={`font-mono ${Math.abs(diff) < 0.01 ? 'text-emerald-400' : 'text-amber-400'}`}>{Math.abs(diff) < 0.01 ? 'None' : `${diff > 0 ? '+' : '−'}${formatMoney(Math.abs(diff), sym)}`}</dd></div>
        </dl>
        <button type="button" className="btn btn-brand w-full mt-4" onClick={onClose}>Done</button>
      </Modal>
    );
  }

  if (!shift) {
    return (
      <Modal title="Open shift" onClose={onClose} className="max-w-sm" showClose>
        <p className="text-xs text-zinc-400 mb-3">Count the cash in the drawer and enter it. Cash sales and paid-outs are counted from this point.</p>
        <CashForm label={`Cash in the drawer (${sym})`} submitLabel="Continue" onSubmit={v => setPending({ title: 'Open shift', go: pin => a.open(v.amount, pin) })} />
      </Modal>
    );
  }
  if (mode === 'move') {
    return (
      <Modal title="Cash in or out" onClose={() => setMode('home')} className="max-w-sm" showClose>
        <CashForm moves label={`Amount (${sym})`} submitLabel="Continue"
          onSubmit={v => setPending({ title: v.kind === 'out' ? 'Cash out' : 'Cash in', go: pin => a.move({ kind: v.kind, amount: v.amount, reason: v.reason }, pin) })} />
      </Modal>
    );
  }
  if (mode === 'close') {
    return (
      <Modal title="Close shift" onClose={() => setMode('home')} className="max-w-sm" showClose>
        {waiting > 0 && <p className="mb-3 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-400">{waiting} payment{waiting === 1 ? ' is' : 's are'} still saved on this phone and not sent yet. Wait until they are sent, or they will count in the next shift.</p>}
        <p className="text-xs text-zinc-400 mb-3">Count all the cash in the drawer. The app compares it with what it expects.</p>
        <CashForm label={`Cash counted (${sym})`} submitLabel="Continue" onSubmit={v => setPending({ title: 'Close shift', go: pin => a.close(v.amount, v.reason, pin) })} />
      </Modal>
    );
  }
  return (
    <Modal title="Shift" onClose={onClose} className="max-w-sm" showClose>
      <p className="text-sm text-white">Open since {formatTime(shift.opened_at)} · {shift.opened_by ?? 'staff'}</p>
      <p className="text-xs text-zinc-400 mt-0.5">Opening cash {formatMoney(shift.opening_float, sym)}</p>
      {shift.moves.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {shift.moves.map(m => <li key={m.id} className="flex justify-between gap-3"><span className="text-zinc-300 min-w-0 truncate">{m.kind === 'out' ? 'Out' : 'In'} · {m.reason}</span><span className="font-mono text-zinc-400">{formatMoney(m.amount, sym)}</span></li>)}
        </ul>
      )}
      <div className="flex gap-2 mt-4">
        <button type="button" className="btn btn-ghost flex-1" onClick={() => setMode('move')}>Cash in / out</button>
        <button type="button" className="btn btn-brand flex-1" onClick={() => setMode('close')}>Close shift</button>
      </div>
    </Modal>
  );
}
