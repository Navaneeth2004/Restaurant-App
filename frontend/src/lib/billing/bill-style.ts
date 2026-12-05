import { safeHex } from 'lib/browser/color';
import type { BillFont, BillLabels, BillStyleSpec } from 'types/core/bill-style';

export const STANDARD_LABELS: BillLabels = { item: 'Item', qty: 'Qty', price: 'Price', total: 'Total', subtotal: 'Subtotal', tax: 'GST', grand: 'Total' };

/** The starting point of a new style (the standard bill's look, 58 mm thermal paper). */
export const DEFAULT_BILL_SPEC: BillStyleSpec = {
  paper: '58mm', font: 'mono', size: 12, align: 'center', logo: true, divider: 'dashed', header: 'band', accent: '#f97316', labels: STANDARD_LABELS,
};

const FONTS: Record<BillFont, string> = {
  mono: "Consolas, 'Lucida Console', Menlo, 'Courier New', monospace",
  sans: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
};
const PLAIN_HEADER = '--bill-head-bg:#fff;--bill-head-fg:#111827;--bill-head-sub:#6b7280;--bill-pill-bg:#f3f4f6;';

/**
 * The CSS of a style: variables that bill.css and print.css read, scoped to `selector` (the real bill, or one preview).
 * Every value comes from a fixed list or a checked colour, so nothing a style says can inject CSS.
 * `withPage` also sets the paper size of the printed page (only the real bill does that).
 */
export function billStyleCss(spec: BillStyleSpec, selector: string, withPage: boolean): string {
  const line = spec.divider === 'none' ? '--bill-line-w:0px;' : `--bill-line:${spec.divider};`;
  const header = spec.header === 'plain' ? PLAIN_HEADER : '';
  const vars = `--brand:${safeHex(spec.accent)};--bill-font:${FONTS[spec.font]};--bill-fs:${spec.size}px;--bill-head-align:${spec.align};${line}${header}`;
  return `${selector}{${vars}}${withPage ? `@page bill{size:${spec.paper} auto;margin:0}` : ''}`;
}
