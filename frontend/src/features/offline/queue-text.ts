import { formatMoney } from 'lib/format/money';
import type { QueueItem } from 'lib/offline/queue';

/** What a saved entry is, in words for the waiter. */
export function queueSummary(i: QueueItem, sym: string): string {
  if (i.kind === 'order') return i.items.map(l => `${l.quantity}× ${l.name}`).join(', ');
  if (i.kind === 'serve') return 'Mark the round as served';
  if (i.kind === 'print') return 'The bill was printed';
  return `Payment of ${formatMoney(i.total, sym)} by ${i.payment.payment_method}`;
}

/** What is lost if the entry is thrown away. */
export function queueLoss(i: QueueItem): string {
  if (i.kind === 'order') return 'It was never sent to the kitchen and will be lost.';
  if (i.kind === 'close') return 'The payment was not recorded. The table is still open: bill it again.';
  if (i.kind === 'print') return 'The bill will not be marked as printed, so cancelling an item will stay free.';
  return 'The round will stay as it is.';
}
