import type { RestaurantSummary } from 'types/office/root';

export const INACTIVE_DAYS = 60;
const DAY_MS = 86_400_000;

/** An active restaurant with no device seen for 60 days or more (never seen: counted from when it was created). */
export function isInactive(r: Pick<RestaurantSummary, 'status' | 'last_seen_at' | 'created_at'>, nowMs: number = Date.now()): boolean {
  if (r.status !== 'active') return false;
  const since = Date.parse(r.last_seen_at ?? r.created_at);
  return !Number.isNaN(since) && nowMs - since >= INACTIVE_DAYS * DAY_MS;
}

/** The list filter: a status, "all", or the special "inactive". */
export const matchesFilter = (r: Pick<RestaurantSummary, 'status' | 'last_seen_at' | 'created_at'>, filter: string, nowMs: number = Date.now()): boolean =>
  (filter === 'all' ? true : filter === 'inactive' ? isInactive(r, nowMs) : r.status === filter);
