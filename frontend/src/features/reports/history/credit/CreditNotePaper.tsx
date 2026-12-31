import Icon from 'components/ui/base/Icon';
import Modal from 'components/ui/base/Modal';
import BillHeader from 'features/billing/components/BillHeader';
import { useBillPrint } from 'features/billing/hooks/print/useBillPrint';
import { formatDate, formatTime } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';
import { qtyLead } from 'lib/orders/items/item-text';
import { useSettings } from 'state/settings/useSettings';
import type { CreditNote } from 'types/credit/credit-notes';

interface Props { note: CreditNote; sym: string; onClose: () => void }

/** One credit note on paper: its own number, the invoice it corrects, what went back and the tax taken back. Printed by the browser (the roll width is the printer's). */
export default function CreditNotePaper({ note: n, sym, onClose }: Props) {
  const s = useSettings();
  const print = useBillPrint();
  const roundOff = n.total - n.taxable - n.non_gst - n.tax;
  const row = (label: string, value: number, minus = false) => value > 0 && (
    <div className="flex justify-between"><span>{label}</span><span>{minus ? '− ' : ''}{formatMoney(value, sym)}</span></div>
  );
  return (
    <Modal title={`Credit note ${n.label}`} className="max-w-sm bill-sheet bill-print-area" padded={false} onClose={onClose} z={70}>
      <BillHeader name={s.restaurant_name} address={s.address} phone={s.phone} logoUrl={s.logo_url} tableLabel={n.table_label ?? 'Bill'}
        dateStr={formatDate(n.created_at, { day: '2-digit', month: 'short', year: 'numeric' })} timeStr={formatTime(n.created_at)} />
      <div className="bill-body bill-items-wrapper">
        <div className="bill-items-area">
          <p style={{ textAlign: 'center', fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase' }}>Credit note</p>
          <p style={{ textAlign: 'center', fontFamily: 'ui-monospace, monospace', fontWeight: 700 }}>{n.label}</p>
          <p className="bill-note" style={{ textAlign: 'center' }}>Against invoice {n.invoice_no}{n.invoice_at ? ` of ${formatDate(n.invoice_at, { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}</p>
          {n.customer_gstin && <p className="bill-note" style={{ textAlign: 'center' }}>GSTIN: {n.customer_gstin}{n.customer_name ? ` · ${n.customer_name}` : ''}</p>}
          <table className="bill-table">
            <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              {n.lines.map(l => (
                <tr key={l.item_id}><td>{l.name}</td><td>{qtyLead(l)}</td><td>{formatMoney(l.price, sym)}</td><td style={{ fontWeight: 600 }}>{formatMoney(l.price * l.quantity, sym)}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="bill-totals">
            {row('Items', n.subtotal)}{row('Discount', n.discount, true)}{row('Charges', n.charges)}
            {row('Taxable value', n.taxable)}{row('Without GST', n.non_gst)}{row('CGST', n.cgst)}{row('SGST', n.sgst)}
            {Math.abs(roundOff) >= 0.005 && <div className="flex justify-between"><span>Round off</span><span>{roundOff < 0 ? '− ' : ''}{formatMoney(Math.abs(roundOff), sym)}</span></div>}
            <div className="bill-grand"><span>Refunded</span><span>{formatMoney(n.total, sym)}</span></div>
          </div>
          <p className="bill-note" style={{ textAlign: 'center' }}>Returned by {n.refund_method} · Reason: {n.reason}</p>
          {s.bill_footer && <p className="bill-footer-text">{s.bill_footer}</p>}
        </div>
      </div>
      <div className="bill-footer no-print">
        <div className="flex gap-2">
          <button type="button" className="bill-btn" onClick={print}><Icon name="printer" className="w-4 h-4" />Print</button>
          <button type="button" className="bill-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}
