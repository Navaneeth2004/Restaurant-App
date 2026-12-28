import type { CSSProperties } from 'react';
import { API_ORIGIN } from 'config/env';
import { fillFields, invoiceLabel } from 'lib/billing/bill-doc';
import type { BillData } from 'lib/billing/bill-doc';
import type { Align, BillBlock } from 'types/core/bill-style';
import DetailBlockView from './DetailBlockViews';
import ItemsBlockView from './ItemsBlockView';
import TotalsBlockView from './TotalsBlockView';

const place = (a: Align): CSSProperties => ({ marginLeft: a === 'left' ? 0 : 'auto', marginRight: a === 'right' ? 0 : 'auto' });
const urlOf = (u: string): string => (u.startsWith('data:') ? u : `${API_ORIGIN}${u}`);

/** What one block draws. The figures (items, totals) are always drawn by the app; a block only decides how they look. */
export default function BlockView({ block: b, data: d }: { block: BillBlock; data: BillData }) {
  switch (b.type) {
    case 'logo':
      return d.logoUrl ? <img className="bill-logo" src={urlOf(d.logoUrl)} alt="" style={{ width: b.size, height: b.size, ...place(b.align) }} /> : null;
    case 'text':
      return <div style={{ fontSize: b.size, fontWeight: b.bold ? 700 : 400, fontStyle: b.italic ? 'italic' : 'normal', textTransform: b.caps ? 'uppercase' : 'none', color: b.color || undefined, whiteSpace: 'pre-wrap' }}>{fillFields(b.text, d)}</div>;
    case 'restaurant':
      return (
        <div style={{ color: b.color || undefined }}>
          <div className="bill-name" style={{ fontSize: b.nameSize, fontWeight: 700 }}>{d.name || 'Restaurant'}</div>
          {b.showAddress && d.address && <div className="bill-sub" style={{ color: 'inherit', opacity: 0.8 }}>{d.address}</div>}
          {b.showPhone && d.phone && <div className="bill-sub" style={{ color: 'inherit', opacity: 0.8 }}>{d.phone}</div>}
        </div>
      );
    case 'meta': {
      const parts = [
        b.showTable && d.tableLabel, b.showDate && d.dateStr, b.showTime && d.timeStr,
        b.showInvoice && invoiceLabel(d.invoiceNo), b.showCustomer && [d.customerName, d.customerPhone].filter(Boolean).join(' · '),
      ].filter((p): p is string => typeof p === 'string' && p !== '');
      return b.layout === 'row'
        ? <div style={{ fontSize: b.size }}>{parts.join(' · ')}</div>
        : <div style={{ fontSize: b.size }}>{parts.map(p => <div key={p}>{p}</div>)}</div>;
    }
    case 'items': return <ItemsBlockView block={b} data={d} />;
    case 'totals': return <TotalsBlockView block={b} data={d} />;
    case 'image':
      return b.asset ? <img className="bill-art" src={`${API_ORIGIN}/api/bill-assets/${b.asset}`} alt="" style={{ display: 'block', width: `${b.width}%`, borderRadius: b.radius, ...place(b.align) }} /> : null;
    case 'divider':
      return <div className="bill-rule" style={{ borderTop: `${b.thickness}px ${b.line} ${b.color || 'currentColor'}` }} />;
    case 'spacer':
      return <div style={{ height: b.height }} />;
    case 'upi': case 'review': case 'social': case 'offer': case 'business': case 'token':
      return <DetailBlockView block={b} data={d} />;
  }
}