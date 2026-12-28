import type { CSSProperties } from 'react';
import type { BillData } from 'lib/billing/bill-doc';
import { upiLink } from 'lib/billing/details/upi';
import type { DetailBlock } from 'types/core/bill-style';
import QrView from './QrView';

const dim: CSSProperties = { opacity: 0.8 };
/** A long link or handle breaks inside the bill instead of running past its edge. */
const wrap: CSSProperties = { overflowWrap: 'anywhere' };

function QrBlock({ text, size, caption, label }: { text: string; size: number; caption: string; label: string }) {
  return (
    <div>
      <QrView text={text} size={size} label={label} />
      {caption !== '' && <div style={{ marginTop: 2 }}>{caption}</div>}
    </div>
  );
}

/** The blocks that print the restaurant's own details (payment QR, review QR, social, offer, business, token). Left out when nothing was entered. */
export default function DetailBlockView({ block: b, data: d }: { block: DetailBlock; data: BillData }) {
  const x = d.details;
  switch (b.type) {
    case 'upi': return <QrBlock text={upiLink(x.upiId, x.upiName, d.payAmount)} size={b.size} caption={b.caption} label="Payment QR code" />;
    case 'review': return <QrBlock text={x.reviewUrl} size={b.size} caption={b.caption} label="Review QR code" />;
    case 'social':
      return (
        <div style={{ fontSize: b.size, fontWeight: b.bold ? 700 : 400, ...wrap }}>
          {b.caption !== '' && <div style={dim}>{b.caption}</div>}
          {x.socials.map(h => <div key={h}>{h}</div>)}
        </div>
      );
    case 'offer':
      return (
        <div style={{ fontSize: b.size, ...wrap, ...(b.boxed ? { border: '1.5px dashed currentColor', padding: '6px 8px' } : {}) }}>
          {b.title !== '' && <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: b.size - 1 }}>{b.title}</div>}
          <div>{x.offerText}</div>
          {x.offerUntil !== '' && <div style={{ ...dim, fontSize: b.size - 1 }}>Valid till {x.offerUntil}</div>}
        </div>
      );
    case 'business':
      return (
        <div style={{ fontSize: b.size, ...wrap }}>
          {b.showLegalName && x.legalName !== '' && <div>{x.legalName}</div>}
          {b.showGstin && x.gstin !== '' && <div>GSTIN: {x.gstin}</div>}
          {b.showFssai && x.fssai !== '' && <div>FSSAI: {x.fssai}</div>}
        </div>
      );
    case 'token':
      return (
        <div>
          {b.label !== '' && <div style={{ fontSize: Math.max(10, b.size / 4), letterSpacing: '.15em', ...dim }}>{b.label}</div>}
          <div style={{ fontSize: b.size, fontWeight: 800, lineHeight: 1.3, padding: '2px 0', overflowWrap: 'anywhere' }}>{d.token}</div>
        </div>
      );
  }
}
