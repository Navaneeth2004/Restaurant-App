import { useCallback } from 'react';
import { fireOrder } from 'api/restaurant/orders.api';
import { errorMessage } from 'api/errors';
import { useToast } from 'state/toast/useToast';

/** Releases the lines that were held: the kitchen starts them now and their ticket prints. Needs a connection. `run` blocks double taps (the actions' busy flag). */
export function useFireRound(run: (fn: () => Promise<void>) => Promise<unknown>, refresh: () => void) {
  const toast = useToast();
  return useCallback((orderId: string) => run(async () => {
    try { await fireOrder(orderId); toast('Sent to the kitchen: start now', 'success'); } catch (e) { toast(errorMessage(e, 'Could not fire the held items'), 'error'); }
    refresh();
  }), [run, toast, refresh]);
}
