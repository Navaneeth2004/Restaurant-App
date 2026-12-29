import { API_BASE } from 'config/env';

/**
 * Is the server reachable? `navigator.onLine` only says the phone has Wi-Fi, not that the internet works, so the answer
 * comes from real requests: a network failure marks us offline, any answer marks us online. While offline a light
 * check runs every few seconds, so the screen recovers by itself.
 */
type Listener = () => void;

const PROBE_MS = 5_000;
const PROBE_TIMEOUT_MS = 4_000;
let online = true;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<Listener>();
const regained = new Set<Listener>();

export const isOnline = (): boolean => online;
export function subscribeConnection(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; }
/** Runs every time the connection comes back (used to send what was saved while offline). */
export function onRegained(l: Listener): () => void { regained.add(l); return () => { regained.delete(l); }; }

async function probe(): Promise<boolean> {
  const ctrl = new AbortController();
  const stop = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
  try { return (await fetch(`${API_BASE}/health`, { cache: 'no-store', signal: ctrl.signal })).ok; } catch { return false; } finally { clearTimeout(stop); }
}

function set(next: boolean): void {
  if (next === online) return;
  online = next;
  listeners.forEach(l => l());
  if (next) {
    if (timer) { clearInterval(timer); timer = null; }
    regained.forEach(l => l());
  } else if (!timer) {
    timer = setInterval(() => { void probe().then(ok => { if (ok) set(true); }); }, PROBE_MS);
  }
}

export const reportReachable = (): void => set(true);
export const reportUnreachable = (): void => set(false);

/** True when a request may go out: already online, or a quick check says the server answers. */
export async function ensureOnline(): Promise<boolean> {
  if (online) return true;
  const ok = await probe();
  if (ok) set(true);
  return ok;
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => set(false));
  window.addEventListener('online', () => { void probe().then(ok => { if (ok) set(true); }); });
}
