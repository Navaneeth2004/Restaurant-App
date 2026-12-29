import { request } from '../http';
import type { Kitchen } from 'types/restaurant/kitchens';

export const listKitchens = (signal?: AbortSignal) => request<Kitchen[]>('/kitchens', { signal });
export const createKitchen = (name: string) => request<Kitchen>('/kitchens', { method: 'POST', json: { name } });
export const renameKitchen = (id: number, name: string) => request<Kitchen>(`/kitchens/${id}`, { method: 'PUT', json: { name } });
/** Exactly one kitchen is the main one: it receives every item that has no kitchen of its own. */
export const makeMainKitchen = (id: number) => request<Kitchen[]>(`/kitchens/${id}/main`, { method: 'PATCH', json: {} });
/** Does this kitchen use printed tickets (KOT)? */
export const setKitchenKot = (id: number, enabled: boolean) => request<void>(`/kitchens/${id}/kot`, { method: 'PATCH', json: { enabled } });
export const deleteKitchen = (id: number) => request<void>(`/kitchens/${id}`, { method: 'DELETE' });
