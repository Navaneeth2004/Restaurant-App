import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Icon from 'components/ui/base/Icon';
import Modal from 'components/ui/base/Modal';
import BillHeader from 'features/billing/components/BillHeader';
import BillItems from 'features/billing/components/BillItems';
import DuplicateStamp from 'features/billing/components/DuplicateStamp';
import BillDocument from 'features/billing/document/BillDocument';
import { useBillLook } from 'features/billing/hooks/useBillLook';
import { useBillSend } from 'features/billing/hooks/print/useBillSend';
import { formatMoney } from 'lib/format/money';
import type { BillData } from 'lib/billing/bill-doc';
import type { BillJob } from 'types/restaurant/bill-print';
import { billDetailsOf, parcelToken } from 'lib/billing/details/bill-details';
import { tableDisplayLabel } from 'lib/input/ids';
import { formatDate, formatTime } from 'lib/format/local-time';
import type { Visit } from 'lib/orders/visits';
import { useSettings } from 'state/settings/useSettings';

/**
 * Reprint of a closed bill. Items, tax rate and totals are the visit's own. The restaurant name, address, phone and the bill
 * style are today's: the server does not store them per bill.
 */
export default function ReprintBill({ visit: v, onClose }: { visit: Visit; onClose: () => void }) {
  const s = useSettings();
  const look = useBillLook(v.orderType);
  const send = useBillSend(v.orders[v.orders.length - 1]?.id, tableDisplayLabel(v.orders[0]?.table_id ?? ''));
  const sym = s.currency_symbol || '₹';
  const dateStr = formatDate(v.startedAt, { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = formatTime(v.startedAt);
  const totals = v.bill ?? { subtotal: v.subtotal, tax: v.tax, total: v.total };
  const billData: BillData = {
    name: s.restaurant_name, address: s.address, phone: s.phone, logoUrl: s.logo_url ?? '', footer: s.bill_footer,
    tableLabel: tableDisplayLabel(v.tableId), dateStr, timeStr, invoiceNo: v.invoiceNo, customerName: v.customerName ?? '', customerPhone: v.customerPhone ?? '',
    customerGstin: v.customerGstin ?? '', items: v.items, totals, sym, taxPercent: v.rate,
    details: billDetailsOf(s, v.startedAt), payAmount: null, token: v.orderType === 'parcel' ? parcelToken(v.tableId) : null,
  };
  const job: BillJob = look.spec ? { paper: look.paper, spec: look.spec, data: billData, classic: null } : {
    paper: look.paper, spec: null, data: null,
    classic: {
      header: { name: s.restaurant_name, address: s.address, phone: s.phone, logoUrl: s.logo_url, tableLabel: tableDisplayLabel(v.tableId), dateStr, timeStr },
      items: v.items, totals, sym, taxPercent: v.rate, footer: s.bill_footer,
      customerGstin: v.customerGstin ?? undefined, customerName: v.customerName ?? undefined, customerPhone: v.customerPhone ?? undefined,
    },
  };
  return (
    <Modal title="Bill" className={`max-w-sm bill-sheet bill-print-area${look.spec ? ' bill-styled' : ''}`} padded={false} onClose={onClose} z={70}>
      {!look.spec && <BillHeader name={s.restaurant_name} address={s.address} phone={s.phone} logoUrl={s.logo_url} tableLabel={tableDisplayLabel(v.tableId)} dateStr={dateStr} timeStr={timeStr} />}
      <DuplicateStamp copy={send.copy} />
      <div className="bill-body bill-items-wrapper">
        {look.spec ? (
          <BillDocument spec={look.spec} data={billData} />
        ) : (
          <BillItems items={v.items} totals={totals} sym={sym} taxPercent={v.rate} footer={s.bill_footer}
            customerGstin={v.customerGstin ?? undefined} customerName={v.customerName ?? undefined} customerPhone={v.customerPhone ?? undefined} />
        )}
      </div>
      <div className="bill-footer no-print">
        <div className="flex gap-2">
          <button type="button" className="bill-btn" onClick={() => send.print(job, `${tableDisplayLabel(v.tableId)} · ${formatMoney(v.total, sym)}`)}><Icon name="printer" className="w-4 h-4" />Print Bill</button>
          <button type="button" className="bill-btn" onClick={onClose}>Close</button>
        </div>
        <p style={{ textAlign: 'center', fontSize: 10, color: '#aaa', margin: '6px 0 0' }}>For thermal printer: set paper size to <strong>{look.paper}</strong></p>
      </div>
      {send.dialog && <ConfirmDialog {...send.dialog} z={80} />}
    </Modal>
  );
}