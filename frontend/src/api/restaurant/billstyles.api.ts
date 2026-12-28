import { request } from '../http';
import type { AvailableBillStyle, BillStyleChoice, CurrentBillStyle } from 'types/core/bill-style';

/** For parcel bills, this stands for "the standard bill" ('' = the same style as the other bills). */
export const PARCEL_STANDARD = '_standard';

export const listBillStyles = (signal?: AbortSignal) => request<AvailableBillStyle[]>('/bill-styles', { signal });
/** null = back to the standard bill. A locked style is refused by the server. */
export const selectBillStyle = (slug: string | null) => request<void>('/bill-styles/selected', { method: 'PUT', json: { slug } });
/** The style for parcel bills: null = the same as the other bills, PARCEL_STANDARD = the standard bill. */
export const selectParcelBillStyle = (slug: string | null) => request<void>('/bill-styles/selected', { method: 'PUT', json: { slug, for: 'parcel' } });
export const getBillStyleChoice = (signal?: AbortSignal) => request<BillStyleChoice>('/bill-styles/choice', { signal });
export const getCurrentBillStyle = (kind: 'dine_in' | 'parcel', signal?: AbortSignal) =>
  request<CurrentBillStyle | null>('/bill-styles/current', { query: kind === 'parcel' ? { for: 'parcel' } : undefined, signal });
