import type { BillFont } from 'types/core/bill-style';
import type { MergedItem } from 'lib/orders/order-items';
import type { BillTotals } from 'lib/orders/bill';

/** Print-safe system fonts only: the bill must look the same on every till and printer driver. */
export const FONTS: Record<BillFont, string> = {
  mono: "Consolas, 'Lucida Console', Menlo, 'Courier New', monospace",
  sans: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  rounded: "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif",
  condensed: "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif",
  elegant: "'Palatino Linotype', 'Book Antiqua', Palatino, serif",
  display: "Impact, 'Arial Black', sans-serif",
  hand: "'Segoe Print', 'Comic Sans MS', cursive",
};
export const FONT_LABELS: Record<BillFont, string> = {
  mono: 'Typewriter', sans: 'Clean', serif: 'Classic', rounded: 'Friendly', condensed: 'Narrow', elegant: 'Elegant', display: 'Poster', hand: 'Handwritten',
};

/** Everything a bill shows. The figures (`items`, `totals`) always come from the app, never from a style. */
export interface BillData {
  name: string; address: string; phone: string; logoUrl: string; footer: string;
  tableLabel: string; dateStr: string; timeStr: string; invoiceNo: number | null;
  customerName: string; customerPhone: string; customerGstin: string;
  items: ReadonlyArray<MergedItem>; totals: BillTotals; sym: string; taxPercent: number;
}

export const invoiceLabel = (n: number | null): string => (n === null ? '' : `INV-${String(n).padStart(6, '0')}`);

/** The words a text block can insert, written {{like_this}}. */
export const MERGE_FIELDS = ['restaurant', 'address', 'phone', 'table', 'date', 'time', 'footer', 'customer', 'invoice'] as const;

/** Replaces {{restaurant}}, {{table}} ... in a text block; unknown words are left as typed. */
export function fillFields(text: string, d: BillData): string {
  const values: Record<string, string> = {
    restaurant: d.name, address: d.address, phone: d.phone, table: d.tableLabel, date: d.dateStr, time: d.timeStr,
    footer: d.footer, customer: d.customerName, invoice: invoiceLabel(d.invoiceNo),
  };
  return text.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => (Object.keys(values).includes(key) ? values[key] : whole));
}