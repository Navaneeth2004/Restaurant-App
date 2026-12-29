import { useCallback, useMemo, useState } from 'react';
import { inventoryAnalytics, Period } from 'api/restaurant/inventory-analytics.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { todayStr, validateRange } from 'lib/format/local-time';
import { addDays } from 'lib/reports/revenue-insights';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Span } from '../analytics/PeriodBar';

/** The analytics of the chosen period (7 / 30 / 90 days or custom); it reloads when stock or the menu counts change. */
export function useAnalytics() {
  const [span, setSpan] = useState<Span>(30);
  const today = todayStr();
  const [custom, setCustom] = useState<Period>(() => ({ from: addDays(todayStr(), -29), to: todayStr() }));
  const period = useMemo<Period>(() => (span === 'custom' ? custom : { from: addDays(today, -(span - 1)), to: today }), [span, custom, today]);
  const rangeError = validateRange(period.from, period.to);
  const load = useCallback(async (s: AbortSignal) => (rangeError ? null : inventoryAnalytics(period, s)), [period, rangeError]);
  const data = useAsync(load);
  const { reload } = data;
  useSocketEvent(EVENTS.inventoryUpdated, reload);
  useSocketEvent(EVENTS.menuUpdated, reload);
  useRefetchOnReconnect(reload);
  const bar = { span, onSpan: setSpan, custom, onCustom: setCustom, error: rangeError, loading: data.loading, onRefresh: reload };
  return { period, bar, data: data.data, loading: data.loading, error: data.error, reload };
}
