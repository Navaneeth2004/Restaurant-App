import { request } from '../http';
import type { NewNotification, RootNotification } from 'types/office/notifications';

/** Root console: notifications for restaurants. */
export const listNotifications = (signal?: AbortSignal) => request<RootNotification[]>('/root/notifications', { scope: 'root', signal });
export const getNotification = (id: number, signal?: AbortSignal) => request<RootNotification>(`/root/notifications/${id}`, { scope: 'root', signal });
export const createNotification = (body: NewNotification) => request<RootNotification>('/root/notifications', { scope: 'root', method: 'POST', json: body });
export const closePoll = (id: number) => request<RootNotification>(`/root/notifications/${id}/close-poll`, { scope: 'root', method: 'POST' });
