import { useCallback, useEffect } from 'react';
import { isOnline, onRegained } from 'lib/offline/connection';
import { useToast } from 'state/toast/useToast';
import { flushQueue } from '../flush';

const RETRY_MS = 15_000;

/** Sends the saved orders as soon as the connection is back, and checks again every few seconds while any are left. */
export function useOfflineSync(): void {
  const toast = useToast();
  const run = useCallback(async () => {
    if (!isOnline()) return;
    const sent = await flushQueue();
    if (sent > 0) toast(sent === 1 ? 'Saved order sent' : `${sent} saved orders sent`, 'success');
  }, [toast]);

  useEffect(() => {
    void run();
    const off = onRegained(() => { void run(); });
    const timer = setInterval(() => { void run(); }, RETRY_MS);
    return () => { off(); clearInterval(timer); };
  }, [run]);
}
