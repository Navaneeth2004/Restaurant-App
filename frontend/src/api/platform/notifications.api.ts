import { request } from '../http';
import type { NewNotification, RootNotification } from 'types/office/notifications';

/** Root console: notifications for restaurants. */
export const listNotifications = (signal?: AbortSignal) => request<RootNotification[]>('/root/notifications', { scope: 'root', signal });
export const getNotification = (id: number, signal?: AbortSignal) => request<RootNotification>(`/root/notifications/${id}`, { scope: 'root', signal });
export const createNotification = (body: NewNotification) => request<RootNotification>('/root/notifications', { scope: 'root', method: 'POST', json: body });
/** The name restaurants see as the sender of notices. */
export const companyName = (signal?: AbortSignal) => request<{ name: string }>('/root/company-name', { scope: 'root', signal });
export const saveCompanyName = (name: string) => request<{ name: string }>('/root/company-name', { scope: 'root', method: 'PUT', json: { name } });
export const closePoll = (id: number) => request<RootNotification>(`/root/notifications/${id}/close-poll`, { scope: 'root', method: 'POST' });
