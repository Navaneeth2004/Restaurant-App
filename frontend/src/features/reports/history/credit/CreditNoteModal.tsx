import { checkApprover } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { formatMoney } from 'lib/format/money';
import { qtyLead } from 'lib/orders/items/item-text';
import { REFUND_METHODS } from './credit-input';
import { useCreditNote } from './useCreditNote';

interface Props { orderId: string; sym: string; onClose: () => void; onIssued: () => void }

const STEP = 'w-9 h-9 rounded-lg border border-surface-border bg-surface-raised text-white text-lg leading-none disabled:opacity-30';

/** A refund after the bill was closed: choose what goes back, say why and how the money was returned, then an admin or a supervisor approves with their PIN. */
export default function CreditNoteModal({ orderId, sym, onClose, onIssued }: Props) {
  const c = useCreditNote(orderId, onIssued);
  const items = c.info?.items ?? [];
  const blocked = c.info && !c.info.credit_allowed;
  return (
    <>
      {c.askPin && <PinModal title="Approval needed" subtitle="An admin or a supervisor must approve this credit note" verify={checkApprover} onSuccess={pin => void c.submit(pin)} onCancel={() => c.setAskPin(false)} />}
      <Modal title="Credit note" onClose={onClose} sheet showClose className="max-w-lg">
        <h3 className="font-bold text-white text-base">Credit note</h3>
        <p className="text-zinc-500 text-xs mt-0.5 mb-4">A refund after the bill was closed. The bill stays as it was; the credit note is a separate numbered paper that reduces it and goes into the GST return.</p>
        <ErrorNotice error={c.error} onRetry={c.reload} fallback="Could not load this bill" />
        {blocked && <p className="text-amber-400 text-xs">This bill has no invoice number (it was complimentary), so it cannot have a credit note.</p>}
        {c.info && !blocked && (
          <>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">What is being refunded</p>
              <button type="button" className="text-xs text-brand-400 hover:underline" onClick={c.all}>Refund everything left</button>
            </div>
            <ul className="divide-y divide-surface-border/50 rounded-lg border border-surface-border/60 px-3">
              {items.map(i => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{i.name}</p>
                    <p className="text-[11px] text-zinc-500">{formatMoney(i.price, sym)} each · {i.left > 0 ? `${qtyLead({ quantity: i.left, unit: i.unit })} left to refund` : 'all refunded already'}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button type="button" className={STEP} aria-label={`Less ${i.name}`} disabled={(c.qty[i.id] ?? 0) <= 0} onClick={() => c.bump(i, -1)}>−</button>
                    <span className="w-10 text-center font-mono text-sm text-white">{c.qty[i.id] ?? 0}</span>
                    <button type="button" className={STEP} aria-label={`More ${i.name}`} disabled={(c.qty[i.id] ?? 0) >= i.left} onClick={() => c.bump(i, 1)}>+</button>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-zinc-500 mt-2">Items before tax and any discount: <span className="font-mono text-zinc-300">{formatMoney(c.estimate, sym)}</span>. The exact credit, with its tax, is worked out when it is issued.</p>

            <label className="label mt-4" htmlFor="credit-method">The money was returned as</label>
            <select id="credit-method" className="input w-full" value={c.method} onChange={e => c.setMethod(REFUND_METHODS.find(m => m.value === e.target.value)?.value ?? 'cash')}>
              {REFUND_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            <label className="label mt-3" htmlFor="credit-reason">Reason</label>
            <textarea id="credit-reason" className="input w-full" rows={2} maxLength={200} value={c.reason} onChange={e => c.setReason(e.target.value)} />

            <div className="flex gap-2 mt-5">
              <button type="button" className="btn flex-1 text-sm" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-brand flex-1 text-sm" disabled={!c.ready || c.busy} onClick={() => c.setAskPin(true)}>Continue</button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
