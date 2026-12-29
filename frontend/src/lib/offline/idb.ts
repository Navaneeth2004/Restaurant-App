/** A tiny key-value store on IndexedDB. Where IndexedDB is missing (tests, some private modes) it keeps the data in memory. */
export type StoreName = 'cache' | 'queue';

const DB_NAME = 'pos_offline';
const STORES: ReadonlyArray<StoreName> = ['cache', 'queue'];
const memory: Record<StoreName, Map<string, unknown>> = { cache: new Map(), queue: new Map() };
let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (opening) return opening;
  opening = new Promise(resolve => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return opening;
}

function wait<T>(req: IDBRequest<T>): Promise<T | undefined> {
  return new Promise(resolve => { req.onsuccess = () => resolve(req.result); req.onerror = () => resolve(undefined); });
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await open();
  if (!db) return memory[store].get(key) as T | undefined;
  return wait<T>(db.transaction(store).objectStore(store).get(key));
}

export async function idbPut(store: StoreName, key: string, value: unknown): Promise<void> {
  const db = await open();
  if (!db) { memory[store].set(key, value); return; }
  await wait(db.transaction(store, 'readwrite').objectStore(store).put(value, key));
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  const db = await open();
  if (!db) { memory[store].delete(key); return; }
  await wait(db.transaction(store, 'readwrite').objectStore(store).delete(key));
}

export async function idbAll<T>(store: StoreName): Promise<T[]> {
  const db = await open();
  if (!db) return Array.from(memory[store].values()) as T[];
  return (await wait<T[]>(db.transaction(store).objectStore(store).getAll())) ?? [];
}

export async function idbClear(store: StoreName): Promise<void> {
  const db = await open();
  if (!db) { memory[store].clear(); return; }
  await wait(db.transaction(store, 'readwrite').objectStore(store).clear());
}
