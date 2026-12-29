import { useCallback, useEffect, useRef, useState } from 'react';
import { claimPrintJob, listPrintJobs, markPrintFailed, markPrinted, reprintJob } from 'api/restaurant/print.api';
import { errorMessage } from 'api/errors';
import { EVENTS } from 'config/events';
import { useIsMounted } from 'hooks/time/useIsMounted';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import { useToast } from 'state/toast/useToast';
import type { PrintJobEvent } from 'types/core/realtime';
import type { PrintJob, PrintJobs } from 'types/restaurant/print';

const POLL_MS = 30_000;
const nextFrame = (): Promise<void> => new Promise(done => { requestAnimationFrame(() => { requestAnimationFrame(() => done()); }); });

/**
 * The screen next to a kitchen printer. It takes each waiting ticket (so no other screen prints it too), draws it, prints it and says so.
 * A ticket that cannot be printed is marked failed and stays in the list to print again; one that was taken by a screen that
 * stopped is offered again after a minute. Nothing here changes an order.
 */
export function usePrintStation(enabled: boolean, kitchenId: number | null) {
  const [jobs, setJobs] = useState<PrintJobs>({ waiting: [], recent: [] });
  const [error, setError] = useState<unknown>(null);
  const [current, setCurrent] = useState<PrintJob | null>(null);
  const working = useRef(false);
  const mounted = useIsMounted();
  const toast = useToast();

  /** Draws the ticket into the hidden print area and opens the printer. Resolves when the browser handed it over. */
  const printNow = useCallback(async (job: PrintJob): Promise<void> => {
    setCurrent(job);
    await nextFrame();
    await document.fonts?.ready;
    window.print();
    if (mounted()) setCurrent(null);
  }, [mounted]);

  const processWaiting = useCallback(async (waiting: PrintJob[]): Promise<void> => {
    working.current = true;
    try {
      for (const job of waiting) {
        let taken: PrintJob;
        try { taken = await claimPrintJob(job.id); } catch { continue; }
        try { await printNow(taken); await markPrinted(taken.id); }
        catch (e) { await markPrintFailed(taken.id, errorMessage(e, 'Printing failed')).catch(() => undefined); }
      }
    } finally { working.current = false; }
  }, [printNow]);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const list = await listPrintJobs(kitchenId, enabled); // `enabled` lets the server tell waiters a printer is connected
      if (!mounted()) return;
      setJobs(list); setError(null);
      if (enabled && list.helper_online !== true && !working.current && list.waiting.length > 0) {
        await processWaiting(list.waiting);
        const after = await listPrintJobs(kitchenId, enabled);
        if (mounted()) setJobs(after);
      }
    } catch (e) { if (mounted()) setError(e); }
  }, [kitchenId, enabled, mounted, processWaiting]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => { void refresh(); }, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);
  useSocketEvent<PrintJobEvent>(EVENTS.printJob, d => { if (d.kitchenId === kitchenId) void refresh(); });
  useRefetchOnReconnect(() => { void refresh(); });

  const reprint = useCallback(async (id: number): Promise<void> => {
    try { await reprintJob(id); toast('Ticket queued to print again', 'success'); await refresh(); }
    catch (e) { toast(errorMessage(e, 'Could not print it again'), 'error'); }
  }, [toast, refresh]);

  return { jobs, error, current, printNow, reprint, helperOnline: jobs.helper_online === true };
}
