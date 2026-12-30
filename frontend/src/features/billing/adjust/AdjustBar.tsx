import PinModal from 'components/pin/PinModal';
import { compLabel } from 'lib/orders/bill/bill-events';
import type { BillQuote, OrderType } from 'types/restaurant/orders';
import AdjustDialog from './AdjustDialog';
import { useAdjust } from './useAdjust';

interface Props { quote: BillQuote; orderId: string | undefined; orderType: OrderType; sym: string; hasCharges: boolean; onChanged: () => void }

const CHIP = 'bill-chip';
const CHIP_ON = 'bill-chip bill-chip-on';

/** Discount, waive charges, complimentary: each needs an admin's or a supervisor's PIN and (to set it) a reason. Not printed. */
export default function AdjustBar({ quote, orderId, orderType, sym, hasCharges, onChanged }: Props) {
  const a = useAdjust(orderId, orderType, onChanged);
  const info = quote.discount_info;
  return (
    <div className="no-print bill-adjust">
      <div className="bill-adjust-row">
        {quote.comp ? <button type="button" className={CHIP_ON} disabled={a.busy} onClick={() => a.remove({ reason: '', complimentary: null })}>Remove complimentary ({compLabel(quote.comp.category)})</button> : (
          <>
            {info ? <button type="button" className={CHIP_ON} disabled={a.busy} onClick={() => a.remove({ reason: '', discount: null })}>Remove discount</button>
              : <button type="button" className={CHIP} disabled={a.busy} onClick={() => a.ask('discount')}>Discount</button>}
            {(hasCharges || quote.charges_waived) && (quote.charges_waived
              ? <button type="button" className={CHIP_ON} disabled={a.busy} onClick={() => a.remove({ reason: '', waive_charges: false })}>Put charges back</button>
              : <button type="button" className={CHIP} disabled={a.busy} onClick={() => a.ask('charges')}>Waive charges</button>)}
            <button type="button" className={CHIP} disabled={a.busy} onClick={() => a.ask('complimentary')}>Complimentary</button>
          </>
        )}
      </div>
      <p className="bill-adjust-note">Needs the PIN of an admin or a supervisor</p>
      {a.step?.at === 'form' && <AdjustDialog kind={a.step.kind} sym={sym} onSubmit={a.toPin} onCancel={a.cancel} />}
      {a.step?.at === 'pin' && <PinModal title="Approval needed" subtitle="An admin or a supervisor must approve this change" verify={a.verify} onSuccess={a.approve} onCancel={a.cancel} />}
    </div>
  );
}
