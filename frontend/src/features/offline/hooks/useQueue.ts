import { useEffect, useState } from 'react';
import { listQueue, subscribeQueue, type QueueItem } from 'lib/offline/queue';

/** What is saved on this device, waiting to be sent. */
export function useQueue(): QueueItem[] {
  const [items, setItems] = useState<QueueItem[]>([]);
  useEffect(() => {
    let alive = true;
    const load = (): void => { void listQueue().then(list => { if (alive) setItems(list); }); };
    load();
    const off = subscribeQueue(load);
    return () => { alive = false; off(); };
  }, []);
  return items;
}
