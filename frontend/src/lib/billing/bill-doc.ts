import type { BillFont } from 'types/core/bill-style';
import type { MergedItem } from 'lib/orders/items/order-items';
import type { BillTotals } from 'lib/orders/bill/bill';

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
  // bundled with the app (styles/fonts), so they look the same on every till
  'plex-mono': "'IBM Plex Mono', Consolas, 'Courier New', monospace",
  'roboto-condensed': "'Roboto Condensed', 'Arial Narrow', Arial, sans-serif",
  'noto-sans': "'Noto Sans', system-ui, sans-serif",
  'noto-serif': "'Noto Serif', Georgia, serif",
  oswald: "Oswald, Impact, sans-serif",
  montserrat: "Montserrat, system-ui, sans-serif",
  bitter: "Bitter, Georgia, serif",
};
export const FONT_LABELS: Record<BillFont, string> = {
  mono: 'Typewriter', sans: 'Clean', serif: 'Classic', rounded: 'Friendly', condensed: 'Narrow', elegant: 'Elegant', display: 'Poster', hand: 'Handwritten',
  'plex-mono': 'Typewriter Pro', 'roboto-condensed': 'Narrow Pro', 'noto-sans': 'Clear Pro', 'noto-serif': 'Serif Pro', oswald: 'Poster Pro',
  montserrat: 'Modern Pro', bitter: 'Slab Pro',
};

/** What the restaurant entered under Bill details, ready to print. Empty = not entered. */
export interface BillDetails {
  upiId: string; upiName: string; reviewUrl: string; socials: ReadonlyArray<string>; offerText: string; offerUntil: string;
  gstin: string; legalName: string; fssai: string;
}

/** Everything a bill shows. The figures (`items`, `totals`) always come from the app, never from a style. */
export interface BillData {
  name: string; address: string; phone: string; logoUrl: string; footer: string;
  tableLabel: string; dateStr: string; timeStr: string; invoiceNo: number | null;
  customerName: string; customerPhone: string; customerGstin: string;
  items: ReadonlyArray<MergedItem>; totals: BillTotals; sym: string; taxPercent: number;
  details: BillDetails;
  /** The parcel's number ("P4"), which is what the customer is given; null on dine-in bills. */
  token: string | null;
  /** What the payment QR asks for: the bill total on a live bill, null (the customer types it) on a reprint of a paid bill. */
  payAmount: number | null;
}

export const invoiceLabel = (n: number | null): string => (n === null ? '' : `INV-${String(n).padStart(6, '0')}`);
/** On the paper: a bill printed before payment has no invoice number yet (it is given when the bill is closed), so it says so. */
export const invoiceText = (n: number | null): string => (n === null ? 'Provisional bill' : invoiceLabel(n));

/** The words a text block can insert, written {{like_this}}. */
export const MERGE_FIELDS = ['restaurant', 'address', 'phone', 'table', 'date', 'time', 'footer', 'customer', 'invoice'] as const;

/** Replaces {{restaurant}}, {{table}} ... in a text block; unknown words are left as typed. */
export function fillFields(text: string, d: BillData): string {
  const values: Record<string, string> = {
    restaurant: d.name, address: d.address, phone: d.phone, table: d.tableLabel, date: d.dateStr, time: d.timeStr,
    footer: d.footer, customer: d.customerName, invoice: invoiceText(d.invoiceNo),
  };
  return text.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => (Object.keys(values).includes(key) ? values[key] : whole));
}