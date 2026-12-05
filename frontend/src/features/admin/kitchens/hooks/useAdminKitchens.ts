import { useCallback } from 'react';
import { createKitchen, deleteKitchen, listKitchens, makeMainKitchen, renameKitchen } from 'api/restaurant/kitchens.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Kitchen } from 'types/restaurant/kitchens';

const NONE: Kitchen[] = [];

export function useAdminKitchens() {
  const load = useCallback((s: AbortSignal) => listKitchens(s), []);
  const { data, error, loading, reload } = useAsync(load);
  useSocketEvent(EVENTS.kitchensUpdated, reload);
  useRefetchOnReconnect(reload);

  const { busy, run } = useToastAction();
  const mutate = async (fn: () => Promise<unknown>, success: string, failure: string): Promise<boolean> => {
    const ok = await run(fn, { success, failure });
    if (ok) reload();
    return ok;
  };
  return {
    kitchens: data ?? NONE, busy, error, reload, loading: loading && data === null,
    add: (name: string) => mutate(() => createKitchen(name), 'Kitchen added', 'Could not add the kitchen'),
    rename: (id: number, name: string) => mutate(() => renameKitchen(id, name), 'Renamed', 'Could not rename the kitchen'),
    makeMain: (id: number) => mutate(() => makeMainKitchen(id), 'Main kitchen changed', 'Could not change the main kitchen'),
    remove: (id: number) => mutate(() => deleteKitchen(id), 'Deleted', 'Could not delete the kitchen'),
  };
}
