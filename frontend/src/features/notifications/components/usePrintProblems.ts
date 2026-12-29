import { useCallback, useEffect, useState } from 'react';
import { listTicketProblems, reprintProblem } from 'api/restaurant/print.api';
import { EVENTS } from 'config/events';
import { useIsMounted } from 'hooks/time/useIsMounted';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { PrintJob } from 'types/restaurant/print';

const POLL_MS = 20_000;
const NONE: PrintJob[] = [];

/** Kitchen tickets that did not print (failed, or nobody printed them for a minute). Only asks when `enabled` (waiters and the admin). */
export function usePrintProblems(enabled: boolean) {
  const [problems, setProblems] = useState<PrintJob[]>(NONE);
  const mounted = useIsMounted();

  const refresh = useCallback(async (): Promise<void> => {
    if (!enabled) return;
    try { const list = await listTicketProblems(); if (mounted()) setProblems(list); }
    catch { /* the bell must never get in the way: it keeps what it had */ }
  }, [enabled, mounted]);

  useEffect(() => {
    void refresh();
    if (!enabled) return undefined;
    const timer = setInterval(() => { void refresh(); }, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh, enabled]);
  useSocketEvent(EVENTS.printJob, () => { void refresh(); });
  useRefetchOnReconnect(() => { void refresh(); });

  const printAgain = useCallback(async (id: number): Promise<void> => { await reprintProblem(id); await refresh(); }, [refresh]);
  return { problems: enabled ? problems : NONE, printAgain };
}
