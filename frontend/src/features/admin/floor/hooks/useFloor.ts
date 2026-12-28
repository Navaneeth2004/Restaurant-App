import { useCallback, useMemo, useState } from 'react';
import { listActiveOrders, listKitchenOrders } from 'api/restaurant/orders.api';
import { getReportHistory, getReportToday } from 'api/office/reports.api';
import { listTables } from 'api/restaurant/tables.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useDebouncedCallback } from 'hooks/async/useDebouncedCallback';
import { useNow } from 'hooks/time/useNow';
import { useTableOrders } from 'hooks/async/useTableOrders';
import { hourBuckets } from 'lib/format/hours';
import { toDateInput, todayStr } from 'lib/format/local-time';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Order } from 'types/restaurant/orders';
import type { Table } from 'types/restaurant/tables';
import { computeFloorMetrics } from './floor-metrics';

const NO_TABLES: Table[] = [];
const NO_ORDERS: Order[] = [];
const HOURS = 12;
/** A burst of order events (a busy kitchen) triggers ONE refresh, not one per event: reports are heavy on the server. */
const EVENT_SETTLE_MS = 500;

export function useFloor() {
  const nowMs = useNow(15_000);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const loadTables = useCallback((s: AbortSignal) => listTables(s), []);
  const loadActive = useCallback((s: AbortSignal) => listActiveOrders(s), []);
  const loadKitchen = useCallback((s: AbortSignal) => listKitchenOrders(s), []);
  const loadSummary = useCallback((s: AbortSignal) => getReportToday(s), []);
  // Yesterday + today, so the 12-hour window is complete even right after midnight.
  const loadHistory = useCallback((s: AbortSignal) => getReportHistory({ from: toDateInput(new Date(Date.now() - 86_400_000)), to: todayStr() }, s), []);
  const tables = useAsync(loadTables);
  const active = useAsync(loadActive);
  const kitchen = useAsync(loadKitchen);
  const summary = useAsync(loadSummary);
  const history = useAsync(loadHistory);
  const selectedOrders = useTableOrders(selectedId);

  const { reload: reloadTables } = tables;
  const { reload: reloadActive } = active;
  const { reload: reloadKitchen } = kitchen;
  const { reload: reloadSummary } = summary;
  const { reload: reloadHistory } = history;
  const { reload: reloadSelected } = selectedOrders;
  const refreshLive = useCallback(() => { reloadTables(); reloadActive(); reloadKitchen(); reloadSummary(); reloadSelected(); }, [reloadTables, reloadActive, reloadKitchen, reloadSummary, reloadSelected]);
  const refreshAll = useCallback(() => { refreshLive(); reloadHistory(); }, [refreshLive, reloadHistory]);
  const refreshLiveSoon = useDebouncedCallback(refreshLive, EVENT_SETTLE_MS);
  const refreshAllSoon = useDebouncedCallback(refreshAll, EVENT_SETTLE_MS);
  const reloadTablesSoon = useDebouncedCallback(reloadTables, EVENT_SETTLE_MS);

  useSocketEvent(EVENTS.newOrder, refreshLiveSoon);
  useSocketEvent(EVENTS.orderUpdated, refreshLiveSoon);
  useSocketEvent(EVENTS.orderDelivered, refreshLiveSoon);
  useSocketEvent(EVENTS.orderItemCancelled, refreshLiveSoon);
  useSocketEvent(EVENTS.orderRoundCancelled, refreshLiveSoon);
  useSocketEvent(EVENTS.orderClosed, refreshAllSoon);
  useSocketEvent(EVENTS.tablesUpdated, reloadTablesSoon);
  useRefetchOnReconnect(refreshAll);

  const tableList = tables.data ?? NO_TABLES;
  const activeOrders = active.data ?? NO_ORDERS;
  // paid parcels the kitchen has not handed over yet (they are closed, so the floor's own list does not have them)
  const heldParcels = useMemo(() => (kitchen.data ?? NO_ORDERS).filter(o => o.kitchen_pending === 1), [kitchen.data]);
  const metrics = useMemo(() => computeFloorMetrics(tableList, activeOrders, nowMs), [tableList, activeOrders, nowMs]);
  const hourly = useMemo(() => {
    // an order can appear in both lists while it is being closed: count each id once
    const byId = new Map<string, string>();
    for (const o of [...(history.data ?? NO_ORDERS), ...activeOrders]) byId.set(o.id, o.created_at);
    return hourBuckets([...byId.values()], nowMs, HOURS);
  }, [activeOrders, history.data, nowMs]);

  return {
    nowMs, tables: tableList, activeOrders, heldParcels, metrics, hourly, summary: summary.data,
    loading: tables.loading && tables.data === null, error: tables.error ?? active.error, reload: refreshAll,
    selected: tableList.find(t => t.id === selectedId) ?? null, selectedId, select: (id: string) => setSelectedId(p => (p === id ? null : id)), clear: () => setSelectedId(null),
    selectedOrders: selectedOrders.orders,
  };
}

export type FloorState = ReturnType<typeof useFloor>;
