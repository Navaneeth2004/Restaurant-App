import { formatMoney } from 'lib/format/money';
import type { MergedItem } from 'lib/orders/items/order-items';
import type { BillTotals } from 'lib/orders/bill/bill';
import { qtyText } from 'lib/orders/items/item-text';
import TotalLines from 'features/billing/lines/TotalLines';
import { totalRows } from 'lib/orders/bill/bill-rows';

interface Props {
  items: ReadonlyArray<MergedItem>; totals: BillTotals; sym: string; taxPercent: number; footer?: string;
  customerGstin?: string; customerName?: string; customerPhone?: string;
}

export default function BillItems({ items, totals, sym, taxPercent, footer, customerGstin, customerName, customerPhone }: Props) {
  return (
    <div className="bill-items-area">
      {customerGstin && (
        <div className="bill-gstin-box">
          <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: '#6366f1' }}>B2B Tax Invoice</div>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 700 }}>GSTIN: {customerGstin}</div>
          {customerName && <div>{customerName}{customerPhone ? ` · ${customerPhone}` : ''}</div>}
        </div>
      )}
      <table className="bill-table">
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
        <tbody>
          {items.map(it => (
            <tr key={`${it.name}|${it.addons?.join()}|${it.note}|${it.price}`}>
              <td><div>{it.name}</div>{!!it.addons?.length && <div className="bill-note">+ {it.addons.join(', ')}</div>}{it.note && <div className="bill-note">{it.note}</div>}</td>
              <td>{qtyText(it)}</td>
              <td>{formatMoney(it.price, sym)}</td>
              <td style={{ color: '#111827', fontWeight: 600 }}>{formatMoney(it.price * it.quantity, sym)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bill-totals">
        <TotalLines rows={totalRows(totals, taxPercent, !!customerGstin)} sym={sym} />
        <div className="bill-grand"><span>Total</span><span>{formatMoney(totals.total, sym)}</span></div>
      </div>
      {footer && <p className="bill-footer-text">{footer}</p>}
      {customerGstin && <p className="bill-footer-text" style={{ border: 'none', marginTop: 0, fontSize: 9 }}>Tax Invoice issued under GST · SAC applicable</p>}
    </div>
  );
}