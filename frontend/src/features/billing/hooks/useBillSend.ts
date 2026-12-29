import { useCallback } from 'react';
import { isApiError } from 'api/errors';
import { billJobStatus, helperStatus, sendBillJob } from 'api/restaurant/print.api';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { useToast } from 'state/toast/useToast';
import type { BillJob } from 'types/restaurant/bill-print';
import { useBillPrint } from './useBillPrint';

const WATCH_EVERY_MS = 1500;
const WATCH_TRIES = 20;
const pause = (ms: number): Promise<void> => new Promise(done => { setTimeout(done, ms); });

/**
 * "Print Bill". With a print helper's bill printer connected, the waiter is ASKED first and the bill is sent (no print window).
 * Without one, the browser's own print window opens, as before.
 */
export function useBillSend() {
  const browserPrint = useBillPrint();
  const confirm = useConfirmAction();
  const toast = useToast();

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
    try {
      const { id } = await sendBillJob(job);
      toast('Bill sent to the printer', 'success');
      void watch(id);
    } catch (e) {
      if (isApiError(e) && e.code === 'no_bill_printer') { browserPrint(); return; } // the helper went away meanwhile
      throw e;
    }
  }, [browserPrint, toast, watch]);

  /** @param label what the bill is, shown in the question (for example "Table 4 · ₹780") */
  const print = useCallback((job: BillJob, label: string): void => {
    void helperStatus().then(
      s => {
        if (s.bill > 0) confirm.ask({ title: 'Print this bill?', message: `${label} is sent to the bill printer.`, confirmLabel: 'Print', action: () => send(job) });
        else browserPrint();
      },
      () => browserPrint(),
    );
  }, [browserPrint, confirm, send]);

  return { print, dialog: confirm.dialog };
}
