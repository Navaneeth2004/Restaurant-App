import { STORAGE } from 'config/storage-keys';

/**
 * The root console login belongs to one browser tab. This tab's id lives in sessionStorage (a new tab starts empty,
 * so it must log in) and is sent as the X-Root-Tab header next to the httpOnly cookie.
 */
let memory: string | null = null;

function randomHex(bytes: number): string {
  const out = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(out);
  else for (let i = 0; i < bytes; i++) out[i] = Math.floor(Math.random() * 256);
  return Array.from(out, b => b.toString(16).padStart(2, '0')).join('');
}

export function readRootTab(): string | null {
  if (memory) return memory;
  try { return sessionStorage.getItem(STORAGE.rootTab); } catch { return null; }
}

/** This tab's id, made once (before the login code is verified). */
export function ensureRootTab(): string {
  const have = readRootTab();
  if (have) return have;
  memory = randomHex(16);
  try { sessionStorage.setItem(STORAGE.rootTab, memory); } catch { /* the in-memory id still works for this page */ }
  return memory;
}

export function clearRootTab(): void {
  memory = null;
  try { sessionStorage.removeItem(STORAGE.rootTab); } catch { /* nothing to clear */ }
}
