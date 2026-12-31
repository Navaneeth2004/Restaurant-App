import { ReactNode, useCallback, useMemo } from 'react';
import { getNotifications, markNotificationsRead, votePoll } from 'api/restaurant/notifications.api';
import { errorMessage } from 'api/errors';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import { useAuth } from 'state/auth/useAuth';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { useToast } from 'state/toast/useToast';
import type { NotificationItem, NotificationList } from 'types/core/notifications';
import { NotificationsContext } from './notifications-context';

const NONE: NotificationItem[] = [];

/** The restaurant's notifications while someone is signed in. A live event only makes it refetch. */
export default function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { isOn } = useFeatures();
  const toast = useToast();
  const enabled = user !== null && isOn(FEATURE.notifications);
  const load = useCallback(async (s: AbortSignal): Promise<NotificationList | null> => (enabled ? getNotifications(s) : null), [enabled]);
  const { data, reload } = useAsync(load);
  useSocketEvent(EVENTS.notificationsUpdated, reload);
  useRefetchOnReconnect(reload);

  const mark = useCallback(async (body: { ids: number[] } | { all: true }) => {
    try { await markNotificationsRead(body); reload(); }
    catch (e) { toast(errorMessage(e, 'Could not update the notifications'), 'error'); }
  }, [reload, toast]);
  const markRead = useCallback((ids: number[]) => mark({ ids }), [mark]);
  const markAllRead = useCallback(() => mark({ all: true }), [mark]);
  const vote = useCallback(async (id: number, option: number): Promise<boolean> => {
    try { await votePoll(id, option); reload(); return true; }
    catch (e) { toast(errorMessage(e, 'Could not save your vote'), 'error'); return false; }
  }, [reload, toast]);

  const value = useMemo(() => ({ items: data?.items ?? NONE, unread: data?.unread ?? 0, sender: data?.sender ?? 'Developer', markRead, markAllRead, vote, reload }), [data, markRead, markAllRead, vote, reload]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
