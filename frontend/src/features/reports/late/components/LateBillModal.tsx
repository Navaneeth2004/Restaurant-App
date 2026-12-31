import { checkPin } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import ChoicePills from 'components/ui/base/ChoicePills';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { PAYMENT_METHODS } from 'config/payment';
import { formatMoney } from 'lib/format/money';
import { useSettings } from 'state/settings/useSettings';
import { inEarlierMonth } from 'features/reports/late/hooks/late-month';
import { useLateBill } from 'features/reports/late/hooks/useLateBill';
import ItemPickerModal from 'components/picker/ItemPickerModal';
import LateItems from './LateItems';
import LatePicked from './LatePicked';
import LateSplit from './LateSplit';

const TYPES = [{ value: 'dine_in', label: 'Dine in' }, { value: 'parcel', label: 'Parcel' }];
const METHODS = PAYMENT_METHODS.map(m => ({ value: m.key, label: m.label }));

/** "Add missed bill": a sale that was never rung up. It becomes a NEW bill dated now, marked "Late entry", and goes into the bill log. */
export default function LateBillModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const sym = useSettings().currency_symbol || '₹';
  const l = useLateBill(onSaved);
  const { form, patch } = l;
  return (
    <>
      <Modal title="Add missed bill" className="max-w-md" onClose={onClose} z={60}>
        <p className="text-zinc-400 text-xs leading-relaxed mb-3">For a sale that was never rung up. It is added as a new bill with today&apos;s date and the next invoice number, marked &quot;Late entry&quot;, and written to the bill log. Prices come from the menu.</p>
        <ErrorNotice error={l.menu.error ?? l.tables.error} onRetry={() => { l.menu.reload(); l.tables.reload(); }} fallback="Could not load the menu" />
        <div className="flex gap-2 flex-wrap mb-3">
          <ChoicePills label="Order type" options={TYPES} value={form.orderType} onChange={v => patch('orderType', v === 'parcel' ? 'parcel' : 'dine_in')} />
          <ChoicePills label="Payment method" options={METHODS} value={form.method} onChange={v => patch('method', v)} />
        </div>
        {l.needsTable ? (
          <>
            <label className="label" htmlFor="late-table">Table</label>
            <select id="late-table" className="input w-full mb-3" value={form.tableId} onChange={e => patch('tableId', e.target.value)}>
              <option value="">Choose a table</option>
              {(l.tables.data ?? []).filter(t => !t.is_parcel).map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </>
        ) : <p className="text-zinc-500 text-xs mb-3">A parcel needs no table. It gets the next parcel number.</p>}
        {form.method === 'split' && <LateSplit splits={form.splits} sym={sym} onChange={s => patch('splits', s)} />}
        <p className="label">Items sold</p>
        <LateItems menu={l.menu.data ?? []} qty={l.qty} sym={sym} onChange={l.change} onChoose={l.startPicking} />
        <LatePicked lines={l.picked} sym={sym} onRemove={l.removePicked} />
        <p className="text-right text-white text-sm font-bold mt-2 mb-3">Items {formatMoney(l.subtotal, sym)} <span className="font-normal text-zinc-500">· GST is added when the bill is saved</span></p>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <input aria-label="Customer name" className="input" placeholder="Customer name (optional)" value={form.customerName} onChange={e => patch('customerName', e.target.value)} />
          <input aria-label="Customer phone" className="input" placeholder="Phone (optional)" value={form.customerPhone} onChange={e => patch('customerPhone', e.target.value)} />
        </div>
        <label className="label" htmlFor="late-day">Day the sale really happened (optional, a note only)</label>
        <input id="late-day" type="date" className="input w-full mb-3" max={l.today} value={form.saleDate} onChange={e => patch('saleDate', e.target.value)} />
        {inEarlierMonth(form.saleDate, l.today) && <p role="note" className="text-amber-400 text-xs mb-3">That sale was in an earlier month. The bill gets today's date and number, so it goes into THIS month's GST return. If you already filed the return for that month, tell your accountant.</p>}
        <label className="label" htmlFor="late-reason">Why was it missed?</label>
        <textarea id="late-reason" className="input w-full" rows={2} maxLength={200} value={form.reason} onChange={e => patch('reason', e.target.value)} />
        <div className="flex gap-2 mt-4">
          <button type="button" className="btn flex-1 text-sm" onClick={onClose} disabled={l.busy}>Cancel</button>
          <button type="button" className="btn btn-brand flex-1 text-sm" disabled={!l.canSave} onClick={l.askPin}>Add bill</button>
        </div>
      </Modal>
      {l.picking && <ItemPickerModal item={l.picking} sym={sym} z={70} onAdd={l.addPicked} onClose={() => l.startPicking(null)} />}
      {l.pinOpen && <PinModal title="Admin PIN required" subtitle="Enter the admin PIN to add this bill" verify={checkPin} onSuccess={pin => void l.save(pin)} onCancel={l.closePin} />}
    </>
  );
}
