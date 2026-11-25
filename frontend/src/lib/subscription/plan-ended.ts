import { STORAGE } from 'config/storage-keys';

/** "Continue in read-only mode" is remembered for this browser tab, per end date (a new end date asks again). */
export function wasDismissed(endedAt: string): boolean {
  try { return sessionStorage.getItem(STORAGE.planEndedSeen) === endedAt; } catch { return false; }
}
export function rememberDismissed(endedAt: string): void {
  try { sessionStorage.setItem(STORAGE.planEndedSeen, endedAt); } catch { /* optional */ }
}
