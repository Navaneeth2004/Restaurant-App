import { errorMessage, isApiError } from 'api/errors';
import { billPrinted, closeOrder, deliverOrder, submitOrder } from 'api/restaurant/orders.api';
import { listQueue, patchItem, removeItem, type QueueItem } from 'lib/offline/queue';

/**
 * Sends what was saved while offline, oldest first, one at a time.
 *  - No connection / server trouble: stop and try again later (nothing is lost, nothing is sent twice: every entry
 *    carries a request id the server remembers for 7 days).
 *  - The server refuses it (the table was billed, moved, merged, an item ran out...): the entry stays as
 *    "needs attention" with the reason, and the waiter decides. Nothing is dropped silently.
 *  - Signed out: stop and wait for someone to sign in.
 */
const MAX_SERVER_TRIES = 5;
let running = false;

type Verdict = 'retry' | 'sign-in' | 'attention';

export function verdictOf(e: unknown): Verdict {
  if (!isApiError(e)) return 'retry';
  if (e.status === 0 || e.status >= 500 || e.status === 429) return 'retry';
  return e.status === 401 ? 'sign-in' : 'attention';
}

async function sendOne(item: QueueItem): Promise<void> {
  if (item.kind === 'order') {
    await submitOrder(item.tableId, item.items, item.id, {
      expect: { session_id: item.sessionId, force: item.force }, queuedAt: item.createdAt, timeoutMs: 20_000,
    });
  } else if (item.kind === 'serve') {
    await deliverOrder(item.orderId, item.createdAt);
  } else if (item.kind === 'print') {
    await billPrinted(item.orderId, item.at, item.createdAt);
  } else {
    await closeOrder(item.orderId, { ...item.payment, order_ids: item.orderIds, expect_total: item.total, offline_at: item.paidAt }, item.createdAt);
  }
}

/** Returns how many entries were sent. */
export async function flushQueue(): Promise<number> {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    for (const item of await listQueue()) {
      if (item.status !== 'pending') continue;
      try {
        await sendOne(item);
        await removeItem(item.id);
        sent += 1;
      } catch (e) {
        const verdict = verdictOf(e);
        const serverTrouble = verdict === 'retry' && isApiError(e) && e.status > 0; // only real server errors count as a try
        if (verdict === 'attention' || (serverTrouble && item.attempts + 1 >= MAX_SERVER_TRIES)) {
          await patchItem(item.id, { status: 'attention', reason: errorMessage(e, 'The server could not take this order.') });
          continue;
        }
        if (serverTrouble) await patchItem(item.id, { attempts: item.attempts + 1 });
        break;
      }
    }
  } finally { running = false; }
  return sent;
}
