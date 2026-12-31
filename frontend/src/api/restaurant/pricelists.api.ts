import { request } from '../http';
import type { AddonPriceChange, ListedAddonPrice, ListedPrice, PriceChange, PriceList, PriceLists } from 'types/restaurant/pricelists';

export const listPriceLists = (signal?: AbortSignal) => request<PriceLists>('/price-lists', { signal });
export const createPriceList = (name: string) => request<PriceList>('/price-lists', { method: 'POST', json: { name } });
export const renamePriceList = (id: number, name: string) => request<PriceList>(`/price-lists/${id}`, { method: 'PUT', json: { name } });
export const deletePriceList = (id: number) => request<void>(`/price-lists/${id}`, { method: 'DELETE' });
export const listedPrices = (id: number, signal?: AbortSignal) => request<ListedPrice[]>(`/price-lists/${id}/prices`, { signal });
export const saveListedPrices = (id: number, prices: ReadonlyArray<PriceChange>) => request<ListedPrice[]>(`/price-lists/${id}/prices`, { method: 'PUT', json: { prices } });
export const listedAddonPrices = (id: number, signal?: AbortSignal) => request<ListedAddonPrice[]>(`/price-lists/${id}/addon-prices`, { signal });
export const saveListedAddonPrices = (id: number, prices: ReadonlyArray<AddonPriceChange>) => request<ListedAddonPrice[]>(`/price-lists/${id}/addon-prices`, { method: 'PUT', json: { prices } });
/** null = standard prices */
export const setParcelList = (listId: number | null) => request<{ parcel_list: number | null }>('/price-lists/parcel', { method: 'PUT', json: { list_id: listId } });
export const setTableList = (tableId: string, listId: number | null) => request<void>(`/price-lists/tables/${encodeURIComponent(tableId)}`, { method: 'PUT', json: { list_id: listId } });
