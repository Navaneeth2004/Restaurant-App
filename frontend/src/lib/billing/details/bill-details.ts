import { isParcelId } from 'lib/input/ids';
import { formatDate } from 'lib/format/local-time';
import type { BillData, BillDetails } from 'lib/billing/bill-doc';
import type { BillBlock } from 'types/core/bill-style';
import type { Settings } from 'types/core/settings';

const lines = (text: string | undefined): string[] => (text ?? '').split('\n').map(l => l.trim()).filter(l => l !== '');

/** The restaurant's Bill details as the bill prints them. `whenIso` is the bill's date: an offer is valid that many days after it. */
export function billDetailsOf(s: Settings, whenIso: string): BillDetails {
  const days = Number(s.offer_days);
  const until = new Date(whenIso);
  until.setDate(until.getDate() + (Number.isInteger(days) ? days : 0));
  return {
    upiId: s.upi_id ?? '', upiName: s.upi_name ?? '', reviewUrl: s.review_url ?? '', socials: lines(s.social_handles),
    offerText: s.offer_text ?? '', offerUntil: days >= 1 ? formatDate(until.toISOString(), { day: '2-digit', month: 'short', year: 'numeric' }) : '',
    gstin: s.gstin ?? '', legalName: s.legal_name ?? '', fssai: s.fssai ?? '',
  };
}

/** A parcel's number, "P4", is its token; a table has none. */
export const parcelToken = (tableId: string): string | null => (isParcelId(tableId) ? tableId : null);

/** A block whose details were never entered is left out of the bill (no empty gap, no broken QR). */
export function hasNothingToShow(b: BillBlock, d: BillData): boolean {
  const x = d.details;
  switch (b.type) {
    case 'upi': return x.upiId === '';
    case 'review': return x.reviewUrl === '';
    case 'social': return x.socials.length === 0;
    case 'offer': return x.offerText === '';
    case 'token': return d.token === null;
    case 'business': return !((b.showGstin && x.gstin) || (b.showLegalName && x.legalName) || (b.showFssai && x.fssai));
    default: return false;
  }
}
