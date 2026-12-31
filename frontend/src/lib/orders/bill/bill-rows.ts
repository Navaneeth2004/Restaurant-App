import type { BillTotals } from './bill';

export interface TotalRow {
  label: string; amount: number;
  /** 'minus' is shown as a deduction, 'note' is information only (it is already inside the other rows). */
  kind: 'plain' | 'minus' | 'note';
  /** Small print under the label, e.g. "CGST 2.5% + SGST 2.5%". */
  detail?: string;
}
export interface RowLabels { subtotal: string; tax: string }

const DEFAULT_LABELS: RowLabels = { subtotal: 'Subtotal', tax: 'GST' };
const num = (n: number): string => String(Math.round(n * 100) / 100);

/**
 * The lines above "Total" on a bill: items, discount, charges, tax (one line per rate when the bill has several) and what is outside GST.
 * A bill with none of that gives the two lines it always had: Subtotal and GST.
 */
export function totalRows(t: BillTotals, taxPercent: number, withSplit: boolean, labels: RowLabels = DEFAULT_LABELS): TotalRow[] {
  const rows: TotalRow[] = [{ label: labels.subtotal, amount: t.subtotal, kind: 'plain' }];
  if (t.comp) rows.push({ label: 'Complimentary', amount: t.discount ?? t.subtotal, kind: 'minus' });
  else if ((t.discount ?? 0) > 0) {
    const d = t.discount_info;
    rows.push({ label: d && d.type === 'percent' ? `Discount (${num(d.value)}%)` : 'Discount', amount: t.discount ?? 0, kind: 'minus' });
  }
  for (const c of t.charge_lines ?? []) rows.push({ label: c.label, amount: c.amount, kind: 'plain' });

  const gst = (t.slabs ?? []).filter(s => s.mode === 'gst');
  const split = (rate: number): string | undefined => (withSplit ? `CGST ${num(rate / 2)}% + SGST ${num(rate / 2)}%` : undefined);
  if (gst.length > 1) {
    for (const s of gst) rows.push({ label: `${labels.tax} ${num(s.rate)}%`, amount: s.tax, kind: 'plain', detail: split(s.rate) });
  } else if (gst.length === 1 || !t.slabs) {
    const rate = gst.length === 1 ? gst[0].rate : taxPercent;
    rows.push({ label: `${labels.tax} (${num(rate)}%)`, amount: t.tax, kind: 'plain', detail: split(rate) });
  }
  const round = t.round_off ?? 0;
  if (Math.abs(round) >= 0.005) rows.push({ label: 'Round off', amount: Math.abs(round), kind: round < 0 ? 'minus' : 'plain' });
  if ((t.non_gst ?? 0) > 0) rows.push({ label: 'Not under GST', amount: t.non_gst ?? 0, kind: 'note' });
  return rows;
}
