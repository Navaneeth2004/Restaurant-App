import type { NotificationItem } from 'types/core/notifications';

/** "3", or "9+" past nine; null for nothing (no badge). */
export const badgeText = (unread: number): string | null => (unread <= 0 ? null : unread > 9 ? '9+' : String(unread));

/** The notice to show full-screen: the newest unread pop-up, and only to an admin. */
export const popupFor = (items: ReadonlyArray<NotificationItem>, isAdmin: boolean): NotificationItem | null =>
  (isAdmin ? items.find(i => i.popup && !i.read) ?? null : null);

export const pollPercent = (votes: number, total: number): number => (total > 0 ? Math.round((votes / total) * 100) : 0);
