import { API_BASE } from 'config/env';
import { WINDOW_EVENTS } from 'config/events';
import { readRootTab } from 'lib/browser/root-tab';
import { ensureOnline, isOnline, reportReachable, reportUnreachable } from 'lib/offline/connection';
import { clearReads, isCacheable, loadRead, saveRead } from 'lib/offline/read-cache';
import { ApiError, ErrorExtra, NETWORK_ERROR, OFFLINE_ERROR, TIMEOUT_ERROR } from './errors';

export type Scope = 'app' | 'root' | 'public';
export type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  json?: unknown;
  /** Multipart: Content-Type is set by the browser, never by us. */
  form?: FormData;
  signal?: AbortSignal;
  scope?: Scope;
  /** Longest wait for the answer to start. Default 30 s (2 min for uploads and downloads): a screen never spins forever. */
  timeoutMs?: number;
  /** Set only by the offline queue: it handles a failed send itself instead of being refused up front. */
  skipOfflineGuard?: boolean;
  /** Set only by the offline queue: when (ms) the action was saved on this phone. The server uses it to accept work saved before the plan ended. */
  queuedAt?: number;
}

export interface FailureDetail { code?: string; message: string }

const DEFAULT_TIMEOUT_MS = 30_000;
const LONG_TIMEOUT_MS = 120_000;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try { body = await res.json(); } catch { /* non-JSON error body */ }
  const rec = isRecord(body) ? body : {};
  const { error, code, ...rest } = rec;
  const message = typeof error === 'string' && error ? error : `Request failed (${res.status})`;
  return new ApiError(res.status, message, typeof code === 'string' ? code : undefined, rest as ErrorExtra);
}

/** Central 401/403 policy. Layers above subscribe to these window events. */
export function dispatchFailure(err: ApiError, scope: Scope): void {
  const detail: FailureDetail = { code: err.code, message: err.message };
  const fire = (name: string): void => { window.dispatchEvent(new CustomEvent<FailureDetail>(name, { detail })); };
  if (scope === 'root') {
    if (err.status === 401) fire(WINDOW_EVENTS.rootAuthLost);
    return;
  }
  if (scope !== 'app') return;
  if (err.status === 401 && err.code === 'device_required') { void clearReads(); fire(WINDOW_EVENTS.deviceLost); }
  else if (err.status === 401 && err.code === 'staff_required') fire(WINDOW_EVENTS.staffRequired);
  else if (err.status === 403 && err.code === 'restaurant_suspended') fire(WINDOW_EVENTS.deviceLost);
  else if (err.status === 403 && err.code === 'forbidden') fire(WINDOW_EVENTS.forbidden);
  else if (err.status === 403 && err.code === 'feature_disabled') fire(WINDOW_EVENTS.featureDisabled);
  else if (err.status === 403 && err.code === 'subscription_ended') fire(WINDOW_EVENTS.subscriptionEnded);
  else if (err.status === 403 && err.code === 'admin_pin_required') fire(WINDOW_EVENTS.adminPinRequired);
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const scope = opts.scope ?? 'app';
  // Changes need the live state: with no internet they fail at once with a clear message, never after a long wait.
  if (opts.method && opts.method !== 'GET' && scope !== 'root' && !opts.skipOfflineGuard && !isOnline() && !(await ensureOnline())) {
    throw new ApiError(0, OFFLINE_ERROR);
  }
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  const tab = scope === 'root' ? readRootTab() : null;
  if (tab) headers['X-Root-Tab'] = tab;
  if (opts.queuedAt) headers['X-Queued-At'] = String(opts.queuedAt);

  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, opts.timeoutMs ?? (opts.form ? LONG_TIMEOUT_MS : DEFAULT_TIMEOUT_MS));
  const relay = (): void => ctrl.abort();
  if (opts.signal?.aborted) ctrl.abort(); else opts.signal?.addEventListener('abort', relay, { once: true });

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET', headers, body, signal: ctrl.signal, credentials: 'include', cache: 'no-store',
    });
  } catch (e) {
    if (timedOut) { reportUnreachable(); throw new ApiError(0, TIMEOUT_ERROR); }
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    reportUnreachable();
    throw new ApiError(0, NETWORK_ERROR);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', relay);
  }
  reportReachable();
  if (!res.ok) {
    const err = await toApiError(res);
    dispatchFailure(err, scope);
    throw err;
  }
  return res;
}

/** A read that cannot reach the server falls back to the last good answer (only for the fixed list in read-cache.ts). */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const keep = (!opts.method || opts.method === 'GET') && opts.scope !== 'root' && isCacheable(path);
  let res: Response;
  try { res = await send(path, opts); } catch (e) {
    if (keep && e instanceof ApiError && e.status === 0) { const saved = await loadRead<T>(path, opts.query); if (saved !== undefined) return saved; }
    throw e;
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const value = (text ? JSON.parse(text) : undefined) as T;
  if (keep && value !== undefined) void saveRead(path, opts.query, value);
  return value;
}

export async function requestBlob(path: string, opts: RequestOptions = {}): Promise<Blob> {
  return (await send(path, { timeoutMs: LONG_TIMEOUT_MS, ...opts })).blob();
}

export const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === 'AbortError';
