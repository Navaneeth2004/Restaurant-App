import { formatMoney } from 'lib/format/money';
import type { TotalRow } from 'lib/orders/bill/bill-rows';

/** The lines above "Total" on a printed or shown bill (subtotal, discount, charges, tax per rate). */
export default function TotalLines({ rows, sym }: { rows: ReadonlyArray<TotalRow>; sym: string }) {
  return (
    <>
      {rows.map(r => (
        <div key={r.label} className="bill-line" style={r.kind === 'note' ? { fontStyle: 'italic', opacity: 0.7, fontSize: '0.9em' } : undefined}>
          <span>{r.label}{r.detail && <span style={{ fontSize: 10, opacity: 0.7, marginLeft: 4 }}>{r.detail}</span>}</span>
          <span>{r.kind === 'minus' ? '− ' : ''}{formatMoney(r.amount, sym)}</span>
        </div>
      ))}
    </>
  );
}
