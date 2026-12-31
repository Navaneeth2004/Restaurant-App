import { useEffect, useMemo, useState } from 'react';
import { checkApprover } from 'api/access/staff.api';
import PinModal from 'components/pin/PinModal';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Icon from 'components/ui/base/Icon';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import { errorMessage } from 'api/errors';
import { formatDate, formatTime } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import { parseTaxPercent } from 'lib/orders/bill/bill';
import { countQuantity, mergeItems } from 'lib/orders/items/order-items';
import { billSignature } from 'lib/offline/quote/quote-cache';
import { useSettings } from 'state/settings/useSettings';
import type { Order, OrderType } from 'types/restaurant/orders';
import type { Table } from 'types/restaurant/tables';
import AdjustBar from 'features/billing/adjust/AdjustBar';
import { buildBill } from 'features/billing/bill-job';
import BillDocument from '../document/BillDocument';
import { useBillLook } from '../hooks/useBillLook';
import { useBillSend } from 'features/billing/hooks/print/useBillSend';
import { useBillQuote } from 'features/billing/adjust/useBillQuote';
import { useCloseBill } from '../hooks/useCloseBill';
import { usePaymentForm } from '../hooks/usePaymentForm';
import { buildPaymentInput } from '../payment-input';
import BillHeader from './BillHeader';
import BillItems from './BillItems';
import BillWarnings, { Warning } from './BillWarnings';
import PaymentTab from './payment/PaymentTab';
import SplitBillModal from 'features/billing/split/SplitBillModal';

interface Props { orders: ReadonlyArray<Order>; table: Table; onClose: () => void; onClosed: () => void; onQueued: () => void }

/** The bill of one table visit. `orders` is a snapshot taken when the bill was opened, so it cannot shift while paying. */
export default function BillModal({ orders, table, onClose, onClosed, onQueued }: Props) {
  const settings = useSettings();
  const sym = settings.currency_symbol || '₹';
  const taxPercent = parseTaxPercent(settings.tax_percent);
  const items = useMemo(() => mergeItems(orders.flatMap(o => o.items)), [orders]);
  const opened = useState(() => new Date().toISOString())[0];
  const lastId = orders[orders.length - 1]?.id;

  const [tab, setTab] = useState<'bill' | 'payment'>('bill');
  const [visited, setVisited] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [warning, setWarning] = useState<Warning>(null);
  const [askPin, setAskPin] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>(table.is_parcel ? 'parcel' : 'dine_in');
  const signature = useMemo(() => billSignature(orders, orderType), [orders, orderType]);
  const { quote, error, saved, reload } = useBillQuote(lastId, orderType, signature);
  const total = quote?.total ?? 0;
  const pay = usePaymentForm(total, { orderType, customerName: table.customer_name ?? '', customerPhone: table.customer_phone ?? '' });
  const { syncTotal } = pay;
  const where = useMemo(() => ({ tableId: table.id, tableLabel: table.label }), [table.id, table.label]);
  const { busy, close } = useCloseBill(orders, where, onClosed, onQueued);
  const look = useBillLook(pay.form.orderType);
  const send = useBillSend(lastId, table.label);

  // the figures come from the server: when they change (discount, charges, order type) the amount to receive follows
  useEffect(() => { if (quote) syncTotal(quote.total); }, [quote, syncTotal]);
  useEffect(() => { setOrderType(pay.form.orderType); }, [pay.form.orderType]);

  const showPayment = (): void => { setTab('payment'); setVisited(true); };
  const onAccount = pay.form.method === 'account';
  const submit = (pin?: string): void => { setWarning(null); void close({ ...buildPaymentInput(pay.form, total), pin }, total); };
  const markPaid = (): void => {
    if (!quote) return;
    if (onAccount) { setAskPin(true); return; }
    if (!visited && !quote.comp) setWarning('no-method');
    else if (pay.bigShortfall) setWarning('short');
    else submit();
  };

  const dateStr = formatDate(opened, { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = formatTime(opened);
  const totals = quote ?? { subtotal: 0, tax: 0, total: 0 };
  const gstin = pay.form.customerGstin.trim();
  const { billData, job } = buildBill({ settings, table, form: pay.form, items, totals, sym, taxPercent, openedAt: opened, dateStr, timeStr, look });
  return (
    <>
      <Modal title="Bill" className={`max-w-sm bill-sheet bill-print-area${look.spec ? ' bill-styled' : ''}`} padded={false} onClose={onClose}>
        {!look.spec && <BillHeader name={settings.restaurant_name} address={settings.address} phone={settings.phone} logoUrl={settings.logo_url}
          tableLabel={table.label} dateStr={dateStr} timeStr={timeStr} />}
        <div className="bill-tabs no-print" role="tablist">
          <button type="button" role="tab" className="bill-tab" aria-selected={tab === 'bill'} onClick={() => setTab('bill')}>Bill</button>
          <button type="button" role="tab" className="bill-tab" aria-selected={tab === 'payment'} onClick={showPayment}>{visited ? 'Payment ✓' : 'Payment'}</button>
        </div>
        <div className="bill-body bill-items-wrapper" style={{ display: tab === 'bill' ? undefined : 'none' }}>
          {!quote ? (
            error ? <div className="p-4 text-xs text-red-400">{errorMessage(error, 'Could not work out the bill')} <button type="button" className="underline" onClick={reload}>Try again</button></div>
              : <div className="p-6 flex justify-center"><Spinner /></div>
          ) : look.spec ? (
            <BillDocument spec={look.spec} data={billData} />
          ) : (
            <BillItems items={items} totals={totals} sym={sym} taxPercent={taxPercent} footer={settings.bill_footer}
              customerGstin={gstin || undefined} customerName={pay.form.customerName || undefined} customerPhone={pay.form.customerPhone || undefined} />
          )}
        </div>
        {saved && <p className="no-print mx-4 my-2 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-800">No connection. This is the bill as it was last worked out. A payment is saved on this phone and recorded when the connection is back.</p>}
        {quote && tab === 'bill' && !saved && <AdjustBar quote={quote} orderId={lastId} orderType={orderType} sym={sym} hasCharges={quote.charge_lines.length > 0} onChanged={reload} />}
        {tab === 'payment' && (
          <div className="bill-body payment-tab-print-hide">
            <PaymentTab pay={pay} total={total} sym={sym} tableLabel={table.label} itemCount={countQuantity(items)} />
          </div>
        )}
        <div className="bill-footer no-print">
          <button type="button" className="bill-pay-btn" onClick={markPaid} disabled={busy || !quote || (onAccount && !pay.form.account)}>
            {busy ? <><Spinner />Processing…</> : <><Icon name="check" className="w-[18px] h-[18px]" strokeWidth={2.5} />Mark Paid &nbsp;·&nbsp; {quote?.comp ? 'Complimentary' : onAccount ? 'On account' : formatMoney(pay.paid, sym)}</>}
          </button>
          <div className="flex gap-2">
            <button type="button" className="bill-btn" disabled={!quote} onClick={() => send.print(job, `${table.label} · ${formatMoney(total, sym)}`)}><Icon name="printer" className="w-4 h-4" />Print Bill</button>
            {!table.is_parcel && !saved && !quote?.comp && <button type="button" className="bill-btn" disabled={!quote || busy} onClick={() => setSplitting(true)}>Split</button>}
            <button type="button" className="bill-btn" onClick={onClose} disabled={busy}>Close</button>
          </div>
          <p style={{ textAlign: 'center', fontSize: 10, color: '#aaa', margin: '6px 0 0' }}>For thermal printer: set paper size to <strong>{look.paper}</strong></p>
        </div>
      </Modal>
      {send.dialog && <ConfirmDialog {...send.dialog} />}
      {askPin && <PinModal title="Approval needed" subtitle="An admin or a supervisor must approve putting this bill on account" verify={checkApprover} onSuccess={pin => { setAskPin(false); submit(pin); }} onCancel={() => setAskPin(false)} />}
      {splitting && <SplitBillModal orders={orders} orderType={orderType} sym={sym} onClose={() => setSplitting(false)} onDone={onClosed} />}
      <BillWarnings warning={warning} busy={busy} sym={sym} total={total} paid={pay.paid} split={pay.form.method === 'split'}
        onAddDetails={() => { setWarning(null); showPayment(); }} onPayDefault={() => submit()} onPayAnyway={() => submit()} onDismiss={() => setWarning(null)} />
    </>
  );
}