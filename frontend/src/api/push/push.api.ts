import { request } from '../http';

/** The server's web-push key, and whether an alert is already set up for the signed-in admin on any browser. */
export interface PushInfo { key: string; subscribed: boolean }

export const getPushInfo = (signal?: AbortSignal) => request<PushInfo>('/push/key', { signal });
export const subscribePush = (subscription: PushSubscriptionJSON) => request<void>('/push/subscribe', { method: 'POST', json: { subscription } });
export const unsubscribePush = (endpoint: string) => request<void>('/push/unsubscribe', { method: 'POST', json: { endpoint } });
