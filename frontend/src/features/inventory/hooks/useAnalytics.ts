import { useCallback, useState } from 'react';
import { inventoryAnalytics } from 'api/restaurant/inventory-analytics.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import { Period, presetPeriod } from '../analytics/PeriodBar';

/** The analytics of the chosen period; it reloads when stock or the menu counts change. */
export function useAnalytics() {
  const [period, setPeriod] = useState<Period>(() => presetPeriod('30'));
  const load = useCallback((s: AbortSignal) => inventoryAnalytics(period, s), [period]);
  const data = useAsync(load);
  const { reload } = data;
  useSocketEvent(EVENTS.inventoryUpdated, reload);
  useSocketEvent(EVENTS.menuUpdated, reload);
  useRefetchOnReconnect(reload);
  return { period, setPeriod, data: data.data, loading: data.loading, error: data.error, reload };
}
