import { request } from '../http';
import type { KioskContext, KioskMenu, ReadyBoard } from 'types/restaurant/kiosk';
import type { NewOrderItem, Order } from 'types/restaurant/orders';

const base = (token: string) => `/kiosk/${encodeURIComponent(token)}`;
const pub = { scope: 'public' } as const;

export const getKioskContext = (token: string, signal?: AbortSignal) => request<KioskContext>(base(token), { ...pub, signal });
export const getKioskMenu = (token: string, signal?: AbortSignal) => request<KioskMenu>(`${base(token)}/menu`, { ...pub, signal });
export const getKioskOrders = (token: string, signal?: AbortSignal) => request<Order[]>(`${base(token)}/orders`, { ...pub, signal });
export const placeKioskOrder = (token: string, items: NewOrderItem[], clientSessionId: string | null) =>
  request<Order>(`${base(token)}/order`, { ...pub, method: 'POST', json: { items, client_session_id: clientSessionId } });
export const requestKioskBill = (token: string, clientSessionId: string | null) =>
  request<void>(`${base(token)}/bill`, { ...pub, method: 'POST', json: { client_session_id: clientSessionId } });

export const getReadyBoard = (token: string, signal?: AbortSignal) => request<ReadyBoard>(`${base(token)}/ready`, { ...pub, signal });
/** The link of this restaurant's customer ready screen (staff only). `renew` replaces it, so the old link stops working. */
export const getReadyToken = (renew = false) => request<{ token: string }>('/kiosk/ready-token', { method: 'POST', json: { renew } });
