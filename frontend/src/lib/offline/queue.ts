import type { NewOrderItem } from 'types/restaurant/orders';
import { idbAll, idbDelete, idbGet, idbPut } from './idb';

/**
 * Actions taken while offline, kept on this device until they can be sent. Only two kinds exist, both safe to repeat:
 * adding items to a table (the server merges them and remembers the request id) and marking a round served.
 * Cancels, bills, payments and every admin change are NOT queued: they need the live state.
 */
interface Base {
  /** Doubles as the request id the server uses to ignore a repeat. */
  id: string;
  tableLabel: string;
  createdAt: number;
  status: 'pending' | 'attention';
  /** Why it needs attention (what the server said). */
  reason?: string;
  attempts: number;
}
export interface QueuedOrder extends Base {
  kind: 'order';
  tableId: string;
  items: NewOrderItem[];
  /** The visit at the table when the waiter saw it (null = the table was empty). */
  sessionId: string | null;
  /** The waiter chose "send anyway" after the table changed. */
  force: boolean;
}
export interface QueuedServe extends Base { kind: 'serve'; orderId: string }
export type QueueItem = QueuedOrder | QueuedServe;

type Listener = () => void;
const listeners = new Set<Listener>();
const notify = (): void => listeners.forEach(l => l());
export function subscribeQueue(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; }

export const newRequestId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export async function listQueue(): Promise<QueueItem[]> {
  return (await idbAll<QueueItem>('queue')).sort((a, b) => a.createdAt - b.createdAt);
}

export async function enqueue(item: QueueItem): Promise<void> {
  await idbPut('queue', item.id, item);
  notify();
}

export async function patchItem(id: string, patch: Partial<QueueItem>): Promise<void> {
  const cur = await idbGet<QueueItem>('queue', id);
  if (!cur) return;
  await idbPut('queue', id, { ...cur, ...patch });
  notify();
}

export async function removeItem(id: string): Promise<void> {
  await idbDelete('queue', id);
  notify();
}
