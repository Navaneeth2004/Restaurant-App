import type { CSSProperties } from 'react';
import { formatMoney } from 'lib/format/money';
import type { BillData } from 'lib/billing/bill-doc';
import type { ItemsBlock } from 'types/core/bill-style';
import { qtyText } from 'lib/orders/items/item-text';

const rowStyle = (look: ItemsBlock['look'], i: number): CSSProperties => {
  if (look === 'striped' && i % 2 === 1) return { background: 'rgba(0, 0, 0, 0.05)' };
  if (look === 'dotted') return { borderBottom: '1px dotted #9ca3af' };
  return {};
};

/** The items table. Same table markup as the standard bill, so the thermal print rules still apply to it. */
export default function ItemsBlockView({ block: b, data: d }: { block: ItemsBlock; data: BillData }) {
  return (
    <div className="bill-items-area" style={{ padding: 0, fontSize: b.size, ...(b.look === 'boxed' ? { border: '1px solid #d1d5db', borderRadius: 8, padding: 6 } : {}) }}>
      {d.customerGstin && (
        <div className="bill-gstin-box">
          <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: '#6366f1' }}>B2B Tax Invoice</div>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 700 }}>GSTIN: {d.customerGstin}</div>
          {d.customerName && <div>{d.customerName}{d.customerPhone ? ` · ${d.customerPhone}` : ''}</div>}
        </div>
      )}
      <table className="bill-table" style={{ fontSize: b.size }}>
        <thead><tr><th>{b.labels.item}</th><th>{b.labels.qty}</th><th>{b.labels.price}</th><th>{b.labels.total}</th></tr></thead>
        <tbody>
          {d.items.map((it, i) => (
            <tr key={`${it.name}|${it.addons?.join()}|${it.note}|${it.price}`} style={rowStyle(b.look, i)}>
              <td><div>{it.name}</div>{!!it.addons?.length && <div className="bill-note">+ {it.addons.join(', ')}</div>}{b.showNotes && it.note && <div className="bill-note">{it.note}</div>}</td>
              <td>{qtyText(it)}</td>
              <td>{formatMoney(it.price, d.sym)}</td>
              <td style={{ color: '#111827', fontWeight: 600 }}>{formatMoney(it.price * it.quantity, d.sym)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.customerGstin && <p className="bill-footer-text" style={{ border: 'none', marginTop: 4, fontSize: 9 }}>Tax Invoice issued under GST · SAC applicable</p>}
    </div>
  );
}