import { useCallback } from 'react';
import { listShifts } from 'api/cash/shifts.api';
import { useAsync } from 'hooks/async/useAsync';

/** The latest cash shifts, newest first. */
export function useShifts() {
  const load = useCallback((s: AbortSignal) => listShifts(s), []);
  const { data, loading, error, reload } = useAsync(load);
  return { rows: data, loading, error, reload };
}
