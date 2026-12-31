import { useCallback } from 'react';
import { closeOrder } from 'api/restaurant/orders.api';
import { errorMessage, isApiError } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { enqueue, listQueue, newRequestId } from 'lib/offline/queue';
import { useToast } from 'state/toast/useToast';
import type { Order, PaymentInput } from 'types/restaurant/orders';

interface Where { tableId: string; tableLabel: string }

/**
 * Closes the visit. The server closes the whole table session through its LAST order id. Double submit is blocked.
 * The rounds the bill was built from are sent along: if a customer added a round meanwhile the server refuses (409)
 * instead of charging something that is not on the bill.
 * With no connection the payment is saved on this phone (`onQueued`) and sent later with the total the guest was shown: the server
 * closes it only if the bill is still worth that, and gives the invoice number then. Items still waiting to be sent block this: they are not on the bill.
 */
export function useCloseBill(orders: ReadonlyArray<Order>, where: Where, onClosed: () => void, onQueued: () => void) {
  const [busy, run] = useBusy();
  const toast = useToast();
  const { tableId, tableLabel } = where;

  const save = useCallback(async (id: string, input: PaymentInput, total: number): Promise<boolean> => {
    const waiting = await listQueue();
    if (waiting.some(i => i.kind === 'order' && i.tableId === tableId)) {
      toast('Items for this table are still waiting to be sent. Take payment once they have gone through.', 'error');
      return false;
    }
    if (waiting.some(i => i.kind === 'close' && i.orderId === id)) { toast('This payment is already saved on this phone.', 'info'); return false; }
    await enqueue({
      kind: 'close', id: newRequestId(), orderId: id, tableId, tableLabel, orderIds: orders.map(o => o.id), payment: input, total,
      paidAt: new Date().toISOString(), createdAt: Date.now(), status: 'pending', attempts: 0,
    });
    return true;
  }, [orders, tableId, tableLabel, toast]);

  const close = useCallback((input: PaymentInput, total: number) => run(async () => {
    const id = orders[orders.length - 1]?.id;
    if (!id) { toast('No order to close', 'error'); return; }
    try {
      await closeOrder(id, { ...input, order_ids: orders.map(o => o.id) });
      toast('Order closed!', 'success');
      onClosed();
    } catch (e) {
      if (isApiError(e) && e.status === 0 && input.payment_method === 'account') {
        toast('No connection. A bill can only be put on a customer account while connected.', 'error');
        return;
      }
      if (isApiError(e) && e.status === 0) {
        if (await save(id, input, total)) { toast('No connection. The payment is saved on this phone and is recorded when it is back.', 'info'); onQueued(); }
        return;
      }
      toast(errorMessage(e, 'Failed to close the order'), 'error');
    }
  }), [orders, run, toast, onClosed, onQueued, save]);
  return { busy, close };
}
