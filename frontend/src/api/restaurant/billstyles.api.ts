import { request } from '../http';
import type { BillStyle, BillStyleChoice, CurrentBillStyle } from 'types/core/bill-style';
import type { BillStyleInput } from 'types/office/bill-styles';

/** For parcel bills, this stands for "the standard bill" ('' = the same style as the other bills). */
export const PARCEL_STANDARD = '_standard';

export const listBillStyles = (signal?: AbortSignal) => request<BillStyle[]>('/bill-styles', { signal });
export const createBillStyle = (body: BillStyleInput) => request<BillStyle>('/bill-styles', { method: 'POST', json: body });
export const updateBillStyle = (slug: string, body: BillStyleInput) => request<BillStyle>(`/bill-styles/${encodeURIComponent(slug)}`, { method: 'PUT', json: body });
export const deleteBillStyle = (slug: string) => request<{ success: boolean }>(`/bill-styles/${encodeURIComponent(slug)}`, { method: 'DELETE' });
/** Uploads a picture (PNG, JPG, WebP or GIF, up to 4 MB) for a picture block. The server shrinks it to WebP and returns its id. */
export const uploadBillAsset = (file: File) => {
  const form = new FormData();
  form.append('image', file);
  return request<{ id: string }>('/bill-assets', { method: 'POST', form });
};
/** null = back to the standard bill. */
export const selectBillStyle = (slug: string | null) => request<void>('/bill-styles/selected', { method: 'PUT', json: { slug } });
/** The style for parcel bills: null = the same as the other bills, PARCEL_STANDARD = the standard bill. */
export const selectParcelBillStyle = (slug: string | null) => request<void>('/bill-styles/selected', { method: 'PUT', json: { slug, for: 'parcel' } });
export const getBillStyleChoice = (signal?: AbortSignal) => request<BillStyleChoice>('/bill-styles/choice', { signal });
export const getCurrentBillStyle = (kind: 'dine_in' | 'parcel', signal?: AbortSignal) =>
  request<CurrentBillStyle | null>('/bill-styles/current', { query: kind === 'parcel' ? { for: 'parcel' } : undefined, signal });
