import { idbClear, idbGet, idbPut } from './idb';

/**
 * The last good answer for the screens staff work with, so they can still be OPENED with no internet.
 * Only a fixed list of read-only paths is kept: nothing PIN-protected (admin, reports, exports, backups) and nothing
 * secret. It is cleared on sign-out and when the device is unlinked.
 */
const CACHEABLE: ReadonlyArray<RegExp> = [
  /^\/menu$/, /^\/categories$/, /^\/tables$/, /^\/settings$/, /^\/kitchens$/, /^\/notifications$/,
  /^\/orders\/(active|kitchen)$/, /^\/orders\/table\/[^/]+\/all$/,
  /^\/auth\/(features|subscription|device\/status)$/,
];
const MAX_AGE_MS = 7 * 86_400_000;

type Query = Record<string, string | number | boolean | null | undefined> | undefined;
interface Entry { at: number; data: unknown }

export const isCacheable = (path: string): boolean => CACHEABLE.some(r => r.test(path));

function keyOf(path: string, query: Query): string {
  const parts = query ? Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${String(v)}`).sort() : [];
  return parts.length ? `${path}?${parts.join('&')}` : path;
}

export async function saveRead(path: string, query: Query, data: unknown): Promise<void> {
  const entry: Entry = { at: Date.now(), data };
  try { await idbPut('cache', keyOf(path, query), entry); } catch { /* the cache is a convenience: never break a request */ }
}

export async function loadRead<T>(path: string, query: Query): Promise<T | undefined> {
  try {
    const e = await idbGet<Entry>('cache', keyOf(path, query));
    return e && Date.now() - e.at < MAX_AGE_MS ? (e.data as T) : undefined;
  } catch { return undefined; }
}

export const clearReads = (): Promise<void> => idbClear('cache').catch(() => undefined);
