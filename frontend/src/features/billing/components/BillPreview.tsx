import { useBillStyleSheet } from '../hooks/useBillStyleSheet';
import BillDocument from '../document/BillDocument';
import { billTotals } from 'lib/orders/bill';
import { sumLines } from 'lib/format/money';
import type { BillData } from 'lib/billing/bill-doc';
import type { MergedItem } from 'lib/orders/order-items';
import type { BillStyleSpec } from 'types/core/bill-style';

const ITEMS: ReadonlyArray<MergedItem> = [
  { name: 'Chicken Burger', price: 120, quantity: 2, note: '' },
  { name: 'Lemonade', price: 40, quantity: 1, note: 'less sugar' },
  { name: 'Garlic Bread', price: 60, quantity: 1, note: '' },
];
const LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#f97316"/><text x="32" y="43" font-size="32" text-anchor="middle" fill="#fff" font-family="Arial">R</text></svg>')}`;
const SAMPLE: BillData = {
  name: 'Sample Restaurant', address: '12 Main Street', phone: '+91 98765 43210', logoUrl: LOGO, footer: 'Thank you for dining with us!',
  tableLabel: 'Table 4', dateStr: '12 May 2026', timeStr: '1:30 PM', invoiceNo: 1042, customerName: 'Ravi', customerPhone: '', customerGstin: '',
  items: ITEMS, totals: billTotals(sumLines(ITEMS), 5), sym: '₹', taxPercent: 5,
};

/**
 * A sample bill drawn with a style, by the same renderer as the real bill. `id` must be slug-like (it names the CSS scope).
 * mode "thermal" imitates a thermal printer: black and white, with only the blocks meant for paper.
 */
export default function BillPreview({ spec, id, mode = 'screen' }: { spec: BillStyleSpec; id: string; mode?: 'screen' | 'thermal' }) {
  useBillStyleSheet(spec, `[data-bill-preview="${id}"]`, false);
  return (
    <div data-bill-preview={id} aria-hidden="true" className={`bill-sheet rounded-xl border border-surface-border pointer-events-none select-none ${mode === 'thermal' ? 'bill-thermal-sim' : ''}`}>
      <div className="bill-body"><BillDocument spec={spec} data={SAMPLE} /></div>
    </div>
  );
}