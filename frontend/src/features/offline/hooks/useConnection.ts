import { useSyncExternalStore } from 'react';
import { isOnline, subscribeConnection } from 'lib/offline/connection';

/** false while the server cannot be reached. */
export const useConnection = (): boolean => useSyncExternalStore(subscribeConnection, isOnline);
