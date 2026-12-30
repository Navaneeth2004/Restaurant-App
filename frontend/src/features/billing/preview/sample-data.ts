import { billDetailsOf } from 'lib/billing/details/bill-details';
import { formatDate, formatTime } from 'lib/format/local-time';
import { sumLines } from 'lib/format/money';
import { billTotals, parseTaxPercent } from 'lib/orders/bill/bill';
import type { BillData, BillDetails } from 'lib/billing/bill-doc';
import type { MergedItem } from 'lib/orders/items/order-items';
import type { BillStyleSpec } from 'types/core/bill-style';
import type { Settings } from 'types/core/settings';

const ITEMS: ReadonlyArray<MergedItem> = [
  { name: 'Chicken Burger', price: 120, quantity: 2, note: '' },
  { name: 'Lemonade', price: 40, quantity: 1, note: 'less sugar' },
  { name: 'Garlic Bread', price: 60, quantity: 1, note: '' },
];
const LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#f97316"/><text x="32" y="43" font-size="32" text-anchor="middle" fill="#fff" font-family="Arial">R</text></svg>')}`;

const SAMPLE_DETAILS: Settings = {
  restaurant_name: '', address: '', phone: '', bill_footer: '', tax_percent: '5', brand_color: '', currency_symbol: '₹',
  upi_id: 'yourname@bank', upi_name: 'Sample Restaurant', review_url: 'https://g.page/r/your-restaurant/review', social_handles: '@your_restaurant\n+91 98765 43210',
  offer_text: '10% off on your next visit', offer_days: '30', gstin: '22AAAAA0000A1Z5', legal_name: 'Sample Restaurant Pvt Ltd', fssai: '12345678901234',
};

/** The restaurant's own bill details; any it has not entered yet are filled with samples, so every block can be seen in a preview. */
function previewDetails(s: Settings | undefined, whenIso: string): BillDetails {
  const sample = billDetailsOf(SAMPLE_DETAILS, whenIso);
  if (!s) return sample;
  const own = billDetailsOf(s, whenIso);
  return {
    upiId: own.upiId || sample.upiId, upiName: own.upiId ? own.upiName : sample.upiName, reviewUrl: own.reviewUrl || sample.reviewUrl,
    socials: own.socials.length > 0 ? own.socials : sample.socials, offerText: own.offerText || sample.offerText, offerUntil: own.offerText ? own.offerUntil : sample.offerUntil,
    gstin: own.gstin || sample.gstin, legalName: own.legalName || sample.legalName, fssai: own.fssai || sample.fssai,
  };
}

/** A style with a token block is made for parcel bills, so its preview is a parcel bill; any other is shown as a dine-in bill. */
export const previewKind = (spec: BillStyleSpec): 'dine_in' | 'parcel' => (spec.blocks.some(b => b.type === 'token') ? 'parcel' : 'dine_in');

/**
 * A sample bill for previews. With the restaurant's settings it shows its real name, address, logo, footer and tax rate (so the
 * preview looks like the bills it will print); without, a made-up restaurant. The dishes and figures are always sample ones.
 */
export function sampleBillData(s?: Settings, orderType: 'dine_in' | 'parcel' = 'dine_in'): BillData {
  const taxPercent = s ? parseTaxPercent(s.tax_percent) : 5;
  const now = new Date().toISOString();
  const totals = billTotals(sumLines(ITEMS), taxPercent);
  return {
    name: s?.restaurant_name || 'Sample Restaurant', address: s ? s.address : '12 Main Street', phone: s ? s.phone : '+91 98765 43210',
    logoUrl: s?.logo_url || LOGO, footer: s?.bill_footer || 'Thank you for dining with us!',
    tableLabel: orderType === 'parcel' ? 'Parcel 4' : 'Table 4', dateStr: formatDate(now, { day: '2-digit', month: 'short', year: 'numeric' }), timeStr: formatTime(now), invoiceNo: 1042,
    customerName: 'Ravi', customerPhone: '', customerGstin: '', items: ITEMS, totals, sym: s?.currency_symbol || '₹', taxPercent, details: previewDetails(s, now), payAmount: totals.total,
    token: orderType === 'parcel' ? 'P4' : null,
  };
}
