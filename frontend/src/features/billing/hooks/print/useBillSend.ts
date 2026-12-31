import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { isApiError } from 'api/errors';
import { enqueue, newRequestId } from 'lib/offline/queue';
import { billPrinted } from 'api/restaurant/orders.api';
import { billJobStatus, helperStatus, sendBillJob } from 'api/restaurant/print.api';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { useToast } from 'state/toast/useToast';
import type { BillJob } from 'types/restaurant/bill-print';
import type { BillMark } from 'types/restaurant/orders';
import { useBillPrint } from './useBillPrint';

const WATCH_EVERY_MS = 1500;
const WATCH_TRIES = 20;
const pause = (ms: number): Promise<void> => new Promise(done => { setTimeout(done, ms); });

/**
 * "Print Bill". With a print helper's bill printer connected, the waiter is ASKED first and the bill is sent (no print window).
 * Without one, the browser's own print window opens, as before. Every print is reported to the server (`orderId` = any round of the
 * visit): an open visit is marked as printed (a later cancel then needs an admin), and a closed bill printed again is a duplicate.
 * Ctrl+P counts too. A bill still prints when the server cannot be reached: the print is then saved on this phone with the time it happened and
 * reported when the connection is back (a cancel is only sent after that report, so printing offline never makes a cancel free).
 */
export function useBillSend(orderId: string | undefined, label: string) {
  const browserPrint = useBillPrint();
  const confirm = useConfirmAction();
  const toast = useToast();
  const [copy, setCopy] = useState<number | null>(null);
  const reported = useRef(false);

  const report = useCallback(async (): Promise<BillMark | null> => {
    if (!orderId) return null;
    try { return await billPrinted(orderId); } catch (e) {
      if (isApiError(e) && e.status === 0) {
        await enqueue({ kind: 'print', id: newRequestId(), orderId, tableLabel: label, at: new Date().toISOString(), createdAt: Date.now(), status: 'pending', attempts: 0 });
      }
      return null;
    }
  }, [orderId, label]);

  useEffect(() => {
    const before = (): void => { if (!reported.current) void report(); };
    const after = (): void => { reported.current = false; };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, [report]);

  const printInBrowser = useCallback(async (mark?: BillMark | null): Promise<void> => {
    reported.current = true;
    const m = mark === undefined ? await report() : mark;
    if (m && m.duplicate) flushSync(() => setCopy(m.copy));
    browserPrint();
  }, [report, browserPrint]);

  /** Tells the waiter how it went, without blocking anything. */
  const watch = useCallback(async (id: number): Promise<void> => {
    for (let i = 0; i < WATCH_TRIES; i++) {
      await pause(WATCH_EVERY_MS);
      try {
        const s = await billJobStatus(id);
        if (s.status === 'printed') { toast('Bill printed', 'success'); return; }
        if (s.status === 'failed') { toast(`The bill did not print: ${s.error ?? 'printer error'}`, 'error'); return; }
      } catch { return; }
    }
    toast('The bill printer has not answered yet. Check the printer.', 'error');
  }, [toast]);

  const send = useCallback(async (job: BillJob): Promise<void> => {
    const mark = await report();
    try {
      const { id } = await sendBillJob(mark && mark.duplicate ? { ...job, copy: mark.copy } : job);
      toast('Bill sent to the printer', 'success');
      void watch(id);
    } catch (e) {
      if (isApiError(e) && e.code === 'no_bill_printer') { void printInBrowser(mark); return; } // the helper went away meanwhile
      throw e;
    }
  }, [report, printInBrowser, toast, watch]);

  /** @param label what the bill is, shown in the question (for example "Table 4 · ₹780") */
  const print = useCallback((job: BillJob, label: string): void => {
    void helperStatus().then(
      s => {
        if (s.bill > 0) confirm.ask({ title: 'Print this bill?', message: `${label} is sent to the bill printer.`, confirmLabel: 'Print', action: () => send(job) });
        else void printInBrowser();
      },
      () => { void printInBrowser(); },
    );
  }, [printInBrowser, confirm, send]);

  return { print, dialog: confirm.dialog, copy };
}
