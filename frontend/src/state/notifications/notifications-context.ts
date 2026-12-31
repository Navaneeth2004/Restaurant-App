import { createContext } from 'react';
import type { NotificationItem } from 'types/core/notifications';

export interface NotificationsValue {
  items: ReadonlyArray<NotificationItem>;
  unread: number;
  /** Who the notices are from. */
  sender: string;
  markRead: (ids: number[]) => Promise<void>;
  markAllRead: () => Promise<void>;
  /** true when the vote was saved */
  vote: (id: number, option: number) => Promise<boolean>;
  reload: () => void;
}

const NONE: NotificationItem[] = [];

export const NotificationsContext = createContext<NotificationsValue>({
  items: NONE, unread: 0, sender: 'Developer', markRead: async () => undefined, markAllRead: async () => undefined, vote: async () => false, reload: () => undefined,
});
