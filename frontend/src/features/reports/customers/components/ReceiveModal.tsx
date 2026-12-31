import { checkApprover } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import Modal from 'components/ui/base/Modal';
import { formatMoney } from 'lib/format/money';
import { REFUND_METHODS } from 'features/reports/history/credit/credit-input';
import type { Customer } from 'types/customers/customers';
import { useReceive } from '../hooks/useReceive';

interface Props { customer: Customer; sym: string; onClose: () => void; onDone: () => void }

const standing = (c: Customer, sym: string): string =>
  c.balance > 0 ? `They owe ${formatMoney(c.balance, sym)}.` : c.balance < 0 ? `You hold an advance of ${formatMoney(-c.balance, sym)} for them.` : 'Nothing is owed.';

/** Money received from a customer. More than they owe becomes an advance, used up by their next bills on account. */
export default function ReceiveModal({ customer, sym, onClose, onDone }: Props) {
  const r = useReceive(customer.id, onDone);
  return (
    <>
      {r.askPin && <PinModal title="Approval needed" subtitle="An admin or a supervisor must approve this" verify={checkApprover} onSuccess={pin => void r.submit(pin)} onCancel={() => r.setAskPin(false)} />}
      <Modal title="Receive money" onClose={onClose} sheet showClose className="max-w-md">
        <h3 className="font-bold text-white text-base">Receive money from {customer.name}</h3>
        <p className="text-zinc-500 text-xs mt-0.5 mb-4">{standing(customer, sym)} Money received lowers what they owe. Anything above that is kept as an advance.</p>
        <label className="label" htmlFor="recv-amount">Amount received</label>
        <input id="recv-amount" className="input w-full" type="number" min="0" step="0.50" value={r.amount} onChange={e => r.setAmount(e.target.value)} />
        <label className="label mt-3" htmlFor="recv-method">Paid by</label>
        <select id="recv-method" className="input w-full" value={r.method} onChange={e => r.setMethod(REFUND_METHODS.find(m => m.value === e.target.value)?.value ?? 'cash')}>
          {REFUND_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <label className="label mt-3" htmlFor="recv-note">Note (optional)</label>
        <input id="recv-note" className="input w-full" maxLength={200} value={r.note} onChange={e => r.setNote(e.target.value)} />
        <div className="flex gap-2 mt-5">
          <button type="button" className="btn flex-1 text-sm" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-brand flex-1 text-sm" disabled={!r.ready || r.busy} onClick={() => r.setAskPin(true)}>Continue</button>
        </div>
      </Modal>
    </>
  );
}
