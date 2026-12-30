import { useCallback } from 'react';
import { listBillChanges } from 'api/restaurant/orders.api';
import { useAsync } from 'hooks/async/useAsync';

/** The permanent, read-only bill log of the whole restaurant (newest first). */
export function useChanges() {
  const load = useCallback((s: AbortSignal) => listBillChanges(s), []);
  const { data, loading, error, reload } = useAsync(load);
  return { rows: data, loading, error, reload };
}
