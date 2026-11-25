import { useContext } from 'react';
import { NotificationsContext, NotificationsValue } from './notifications-context';

export const useNotifications = (): NotificationsValue => useContext(NotificationsContext);
