import { request } from '../http';
import type { BillStyleInput, BillStylesAdmin, RootBillStyle, StyleRule } from 'types/office/bill-styles';

/** Root console: bill styles. `_all` as the slug of the rules means "every style". */
export const listBillStyles = (signal?: AbortSignal) => request<BillStylesAdmin>('/root/bill-styles', { scope: 'root', signal });
export const createBillStyle = (body: BillStyleInput) => request<RootBillStyle>('/root/bill-styles', { scope: 'root', method: 'POST', json: body });
export const updateBillStyle = (slug: string, body: BillStyleInput) =>
  request<RootBillStyle>(`/root/bill-styles/${encodeURIComponent(slug)}`, { scope: 'root', method: 'PUT', json: body });
export const deleteBillStyle = (slug: string) => request<{ success: boolean }>(`/root/bill-styles/${encodeURIComponent(slug)}`, { scope: 'root', method: 'DELETE' });
export const setBillStyleRules = (slug: string, rules: StyleRule[]) =>
  request<BillStylesAdmin>(`/root/bill-styles/${encodeURIComponent(slug)}/rules`, { scope: 'root', method: 'PUT', json: { rules } });
/** Uploads a picture (PNG, JPG, WebP or GIF, up to 4 MB) for a picture block. The server shrinks it to WebP and returns its id. */
export const uploadBillAsset = (file: File) => {
  const form = new FormData();
  form.append('image', file);
  return request<{ id: string }>('/root/bill-assets', { scope: 'root', method: 'POST', form });
};