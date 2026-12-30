import { useCallback, useRef, useState } from 'react';
import { cancelOrder, cancelOrderItem, deliverOrder, directBill, listTableOrders, submitOrder } from 'api/restaurant/orders.api';
import { errorMessage, isApiError } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import type { ConfirmRequest } from 'hooks/async/useConfirmAction';
import type { CartLine } from 'lib/orders/cart';
import { isParcelTable } from 'lib/input/ids';
import { cancelWhy } from 'lib/orders/cancel-why';
import { enqueue } from 'lib/offline/queue';
import { useToast } from 'state/toast/useToast';
import type { Order } from 'types/restaurant/orders';
import type { Table } from 'types/restaurant/tables';

interface Args {
  table: Table | null;
  cart: ReadonlyArray<CartLine>;
  hasActiveRound: boolean;
  clearCart: () => void;
  refresh: () => void;
  ask: (r: ConfirmRequest) => void;
  onSent: () => void;
  /** The visit running at the table as this phone last saw it (null = empty). Saved with an order taken offline. */
  sessionId: string | null;
}

const SEND_TIMEOUT_MS = 10_000;
const SAVED = 'Saved on this phone. It goes to the kitchen when the internet is back.';
const offline = (e: unknown): boolean => isApiError(e) && e.status === 0;
/** Once an order is not fresh, was served, or its bill was printed, the server wants an admin's or a supervisor's approval for a cancel. @returns the reason in words, or null when it is some other error */
const approvalWhy = (e: unknown): string | null => (isApiError(e) && e.code === 'cancel_needs_approval' ? cancelWhy(e.extra.why) : null);

/** What is waiting for an approval: one item of a round, or the whole round (`itemId` null), and why. */
export interface CancelTarget { orderId: string; itemId: number | null; why: string }

/** crypto.randomUUID needs a secure context; restaurants often run on plain http inside the LAN. */
const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export function useOrderActions({ table, cart, hasActiveRound, clearCart, refresh, ask, onSent, sessionId }: Args) {
  const [busy, run] = useBusy();
  const toast = useToast();
  const attempt = useRef<{ sig: string; id: string } | null>(null);
  const [approval, setApproval] = useState<CancelTarget | null>(null);

  /** The same cart keeps the same request id until it succeeded, so a retry after a timeout is applied only once. */
  const requestIdFor = (lines: ReadonlyArray<CartLine>): string => {
    const sig = JSON.stringify(lines);
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { sig, id: newId() };
    return attempt.current.id;
  };

  /** Sends ONLY this device's new items; the server merges them into the table's order. */
  const sendToKitchen = useCallback(() => {
    if (!table || cart.length === 0) { toast('Add items first', 'error'); return Promise.resolve(); }
    return run(async () => {
      try {
        const id = requestIdFor(cart);
        try {
          await submitOrder(table.id, cart, id, { timeoutMs: SEND_TIMEOUT_MS });
          toast(`Order sent for ${table.label}`, 'success');
        } catch (e) {
          if (!offline(e)) throw e;
          // No internet: keep the order on this phone. The same request id goes out later, so it can never be applied twice.
          await enqueue({ kind: 'order', id, tableId: table.id, tableLabel: table.label, items: [...cart], sessionId, force: false, createdAt: Date.now(), status: 'pending', attempts: 0 });
          toast(SAVED, 'info');
        }
        attempt.current = null;
        clearCart();
        onSent();
      } catch (e) { toast(errorMessage(e, 'Could not send the order'), 'error'); }
      refresh();
    });
  }, [table, cart, run, clearCart, toast, onSent, refresh, sessionId]);

  /**
   * Gets the table ready to bill: sends unsent items, delivers a round that is still in the kitchen, then returns
   * the fresh order list for the bill (null if a step failed — whatever did succeed stays on the server and is reloaded).
   * A parcel is paid first and handed over after, so its food stays in the kitchen: unsent items go to the kitchen
   * (not straight to the bill) and nothing is delivered.
   */
  const prepareBill = useCallback((): Promise<Order[] | null> => {
    if (!table) return Promise.resolve(null);
    return run(async (): Promise<Order[] | null> => {
      try {
        const parcel = isParcelTable(table);
        if (cart.length > 0) {
          const id = requestIdFor(cart);
          await (hasActiveRound || parcel ? submitOrder(table.id, cart, id) : directBill(table.id, cart, id));
          attempt.current = null;
          clearCart();
        }
        let orders = await listTableOrders(table.id);
        const stillActive = parcel ? undefined : orders.find(o => o.status === 'active');
        if (stillActive) { await deliverOrder(stillActive.id); orders = await listTableOrders(table.id); }
        return orders.length > 0 ? orders : null;
      } catch (e) {
        toast(errorMessage(e, 'Failed to prepare the bill'), 'error');
        return null;
      } finally { refresh(); }
    }).then(result => result ?? null);
  }, [table, cart, hasActiveRound, run, clearCart, toast, refresh]);

  const cancelItem = useCallback((orderId: string, itemId: number) => ask({
    title: 'Remove Item',
    message: 'This item will be removed and the bill total updated. If it was already sent to the kitchen, they will be notified.',
    confirmLabel: 'Remove Item', danger: true, failureText: 'Could not remove the item',
    action: async () => {
      try { await cancelOrderItem(orderId, itemId); } catch (e) { const why = approvalWhy(e); if (why) { setApproval({ orderId, itemId, why }); return; } throw e; }
      toast('Item removed', 'success'); refresh();
    },
  }), [ask, toast, refresh]);

  const cancelRound = useCallback((orderId: string) => ask({
    title: 'Cancel Entire Round',
    message: 'All items in this round will be cancelled and removed from the bill.',
    confirmLabel: 'Cancel Round', danger: true, failureText: 'Could not cancel the round',
    action: async () => {
      try { await cancelOrder(orderId); } catch (e) { const why = approvalWhy(e); if (why) { setApproval({ orderId, itemId: null, why }); return; } throw e; }
      toast('Round cancelled', 'success'); refresh();
    },
  }), [ask, toast, refresh]);

  /** The approver's PIN and a reason were typed: the same cancel again, now with the approval. The server writes it to the bill log. */
  const approveCancel = useCallback((pin: string, reason: string) => {
    const target = approval;
    setApproval(null);
    if (!target) return Promise.resolve();
    return run(async () => {
      try {
        if (target.itemId === null) await cancelOrder(target.orderId, { pin, reason });
        else await cancelOrderItem(target.orderId, target.itemId, { pin, reason });
        toast('Cancelled with approval', 'success');
      } catch (e) { toast(errorMessage(e, 'Could not cancel'), 'error'); }
      refresh();
    });
  }, [approval, run, toast, refresh]);

  /** With printed tickets only there is no kitchen screen to tap: the waiter says the round was served. */
  const markServed = useCallback((orderId: string) => run(async () => {
    try {
      try { await deliverOrder(orderId); toast('Marked as served', 'success'); } catch (e) {
        if (!offline(e)) throw e;
        await enqueue({ kind: 'serve', id: newId(), orderId, tableLabel: table?.label ?? 'Table', createdAt: Date.now(), status: 'pending', attempts: 0 });
        toast(SAVED, 'info');
      }
    } catch (e) { toast(errorMessage(e, 'Could not mark it as served'), 'error'); }
    refresh();
  }), [run, toast, refresh, table]);

  return { busy, sendToKitchen, prepareBill, cancelItem, cancelRound, markServed, approval, approveCancel, dismissApproval: () => setApproval(null) };
}
