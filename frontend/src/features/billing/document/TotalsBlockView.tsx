import type { CSSProperties } from 'react';
import { formatMoney } from 'lib/format/money';
import type { BillData } from 'lib/billing/bill-doc';
import type { TotalsBlock } from 'types/core/bill-style';

const PLAIN_GRAND: CSSProperties = { background: 'none', border: 'none', borderTop: '1px solid currentColor', borderRadius: 0, color: 'inherit', padding: '6px 0' };

/** Subtotal, tax and total. The amounts come from the app; a style only changes the wording and the look. */
export default function TotalsBlockView({ block: b, data: d }: { block: TotalsBlock; data: BillData }) {
  const grand: CSSProperties = b.look === 'plain' ? PLAIN_GRAND : b.look === 'big' ? { fontSize: b.size + 8 } : {};
  return (
    <div className="bill-totals" style={{ fontSize: b.size }}>
      <div className="bill-line"><span>{b.labels.subtotal}</span><span>{formatMoney(d.totals.subtotal, d.sym)}</span></div>
      <div className="bill-line">
        <span>{b.labels.tax} ({d.taxPercent}%){d.customerGstin && <span style={{ fontSize: 10, opacity: 0.7, marginLeft: 4 }}>CGST {d.taxPercent / 2}% + SGST {d.taxPercent / 2}%</span>}</span>
        <span>{formatMoney(d.totals.tax, d.sym)}</span>
      </div>
      <div className="bill-grand" style={{ ...grand, ...(b.look === 'plain' ? {} : { fontSize: grand.fontSize ?? b.size + 4 }) }}><span>{b.labels.grand}</span><span>{formatMoney(d.totals.total, d.sym)}</span></div>
    </div>
  );
}