import { useMemo } from 'react';
import { qrPath } from 'lib/browser/qr';

const QUIET = 3;

/** A QR code drawn as black squares on white, whatever colours surround it: a scanner needs that contrast, and thermal paper has no other. */
export default function QrView({ text, size, label }: { text: string; size: number; label: string }) {
  const qr = useMemo(() => qrPath(text), [text]);
  const side = qr.size + QUIET * 2;
  return (
    <svg className="bill-qr" role="img" aria-label={label} width={size} height={size} viewBox={`${-QUIET} ${-QUIET} ${side} ${side}`} shapeRendering="crispEdges" style={{ display: 'inline-block', verticalAlign: 'top' }}>
      <rect x={-QUIET} y={-QUIET} width={side} height={side} fill="#fff" />
      <path d={qr.d} fill="#000" />
    </svg>
  );
}
