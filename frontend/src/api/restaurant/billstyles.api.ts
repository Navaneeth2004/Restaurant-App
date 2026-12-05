import { request } from '../http';
import type { AvailableBillStyle, CurrentBillStyle } from 'types/core/bill-style';

export const listBillStyles = (signal?: AbortSignal) => request<AvailableBillStyle[]>('/bill-styles', { signal });
/** null = back to the standard bill. A locked style is refused by the server. */
export const selectBillStyle = (slug: string | null) => request<void>('/bill-styles/selected', { method: 'PUT', json: { slug } });
export const getCurrentBillStyle = (signal?: AbortSignal) => request<CurrentBillStyle | null>('/bill-styles/current', { signal });
