import { useCallback } from 'react';
import { getCurrentShift } from 'api/cash/shifts.api';
import { useAsync } from 'hooks/async/useAsync';

/** The cash shift that is open now (null = none). */
export function useShift() {
  const load = useCallback((s: AbortSignal) => getCurrentShift(s), []);
  const { data, loading, error, reload } = useAsync(load);
  return { shift: data ?? null, loading, error, reload };
}
