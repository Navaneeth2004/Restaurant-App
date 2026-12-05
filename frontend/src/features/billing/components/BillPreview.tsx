import { useBillStyleSheet } from '../hooks/useBillStyleSheet';
import { billTotals } from 'lib/orders/bill';
import { sumLines } from 'lib/format/money';
import type { MergedItem } from 'lib/orders/order-items';
import type { BillStyleSpec } from 'types/core/bill-style';
import BillHeader from './BillHeader';
import BillItems from './BillItems';

const SAMPLE: ReadonlyArray<MergedItem> = [
  { name: 'Chicken Burger', price: 120, quantity: 2, note: '' },
  { name: 'Lemonade', price: 40, quantity: 1, note: 'less sugar' },
  { name: 'Garlic Bread', price: 60, quantity: 1, note: '' },
];
const TOTALS = billTotals(sumLines(SAMPLE), 5);

/** A sample bill drawn with a style, by the same components as the real bill. `id` must be a slug-like text (it names the CSS scope). */
export default function BillPreview({ spec, id }: { spec: BillStyleSpec; id: string }) {
  useBillStyleSheet(spec, `[data-bill-preview="${id}"]`, false);
  return (
    <div data-bill-preview={id} aria-hidden="true" className="bill-sheet rounded-xl border border-surface-border pointer-events-none select-none">
      <BillHeader name="Sample Restaurant" address="12 Main Street" tableLabel="Table 4" dateStr="12 May 2026" timeStr="1:30 PM" />
      <div className="bill-body">
        <BillItems items={SAMPLE} totals={TOTALS} sym="₹" taxPercent={5} footer="Thank you for dining with us!" labels={spec.labels} />
      </div>
    </div>
  );
}
