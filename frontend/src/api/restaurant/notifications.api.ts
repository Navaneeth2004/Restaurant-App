import { request } from '../http';
import type { NotificationList, PollView } from 'types/core/notifications';

export const getNotifications = (signal?: AbortSignal) => request<NotificationList>('/notifications', { signal });
export const markNotificationsRead = (body: { ids: number[] } | { all: true }) =>
  request<{ success: boolean }>('/notifications/read', { method: 'POST', json: body });
/** One vote per restaurant (admins only); it can be changed until the poll closes. */
export const votePoll = (id: number, option: number) =>
  request<{ poll: PollView }>(`/notifications/${id}/vote`, { method: 'POST', json: { option } });
