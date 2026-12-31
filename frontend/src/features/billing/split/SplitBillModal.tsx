import { checkApprover } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import Modal from 'components/ui/base/Modal';
import type { Order, OrderType } from 'types/restaurant/orders';
import SplitDone from 'features/billing/split/parts/SplitDone';
import SplitGuests from 'features/billing/split/parts/SplitGuests';
import SplitItemRow from 'features/billing/split/parts/SplitItemRow';
import { MAX_GUESTS, MIN_GUESTS } from './split-input';
import { useSplitBill } from './useSplitBill';

interface Props { orders: ReadonlyArray<Order>; orderType: OrderType; sym: string; onClose: () => void; onDone: () => void }

/** Splits the table's bill: choose how many bills, give each guest their items (or share everything evenly), say how each pays, then close them all. */
export default function SplitBillModal({ orders, orderType, sym, onClose, onDone }: Props) {
  const s = useSplitBill(orders, orderType);
  return (
    <>
    {s.askPin && <PinModal title="Approval needed" subtitle="An admin or a supervisor must approve putting a bill on a customer's account" verify={checkApprover} onSuccess={pin => { s.closePin(); void s.submit(pin); }} onCancel={s.closePin} />}
    <Modal title="Split the bill" onClose={s.result ? undefined : onClose} sheet showClose={!s.result} className="max-w-lg" z={60}>
      {s.result ? <SplitDone result={s.result} sym={sym} onDone={onDone} /> : (
        <>
          <h3 className="font-bold text-white text-base">Split the bill</h3>
          <p className="text-zinc-500 text-xs mt-0.5 mb-3">Each guest gets a bill of their own, with its own invoice number, tax and payment. A discount is shared in proportion.</p>
          {!s.known && <p className="text-amber-400 text-xs">This table has items that are not saved on the server yet. Wait a moment and open the bill again.</p>}
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <span className="text-xs text-zinc-400">Bills</span>
            {Array.from({ length: MAX_GUESTS - MIN_GUESTS + 1 }, (_, i) => MIN_GUESTS + i).map(n => (
              <button key={n} type="button" aria-pressed={s.guests === n} onClick={() => s.setCount(n)}
                className={`w-9 h-9 rounded-lg border text-sm font-semibold ${s.guests === n ? 'bg-brand-500/20 border-brand-500/50 text-brand-300' : 'bg-surface-raised border-surface-border text-zinc-400'}`}>{n}</button>
            ))}
            <button type="button" className="ml-auto text-xs text-brand-400 hover:underline" onClick={s.share}>Share everything evenly</button>
            <button type="button" className="text-xs text-zinc-500 hover:underline" onClick={s.clear}>Clear</button>
          </div>
          <ul className="divide-y divide-surface-border/50 mb-4">
            {s.items.map(i => <SplitItemRow key={i.id} item={i} guests={s.guests} shares={s.shares} left={s.left(i)} sym={sym} onMove={(g, d) => s.move(i, g, d)} />)}
          </ul>
          <SplitGuests items={s.items} guests={s.guests} shares={s.shares} methods={s.methods} sym={sym} customers={s.customers} onMethod={s.pickMethod} onCustomer={s.pickCustomer} />
          <div className="flex gap-2 mt-4">
            <button type="button" className="btn flex-1 text-sm" onClick={onClose} disabled={s.busy}>Cancel</button>
            <button type="button" className="btn btn-brand flex-1 text-sm" disabled={!s.ready || s.busy} onClick={s.start}>Close {s.guests} bills</button>
          </div>
          {!s.ready && s.known && <p className="text-zinc-600 text-[11px] text-center mt-2">Every item must be shared out, and every guest needs at least one.</p>}
        </>
      )}
    </Modal>
    </>
  );
}
