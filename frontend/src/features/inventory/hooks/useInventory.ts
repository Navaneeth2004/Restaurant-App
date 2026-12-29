import { useCallback } from 'react';
import { listInventory } from 'api/restaurant/inventory.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Ingredient } from 'types/restaurant/inventory';

const NONE: Ingredient[] = [];

export function useInventory() {
  const load = useCallback((s: AbortSignal) => listInventory(s), []);
  const list = useAsync(load);
  const { reload } = list;
  useSocketEvent(EVENTS.inventoryUpdated, reload);
  useRefetchOnReconnect(reload);
  const { busy, run } = useToastAction();
  /** Runs a change; on success the list reloads. Resolves true on success. */
  const mutate = async (fn: () => Promise<unknown>, success: string, failure: string): Promise<boolean> => {
    const ok = await run(fn, { success, failure });
    if (ok) reload();
    return ok;
  };
  return {
    ingredients: list.data?.ingredients ?? NONE, lowCount: list.data?.low_count ?? 0, canManage: list.data?.can_manage ?? false, units: list.data?.units ?? [],
    loading: list.loading && list.data === null, error: list.error, reload, busy, mutate,
  };
}
