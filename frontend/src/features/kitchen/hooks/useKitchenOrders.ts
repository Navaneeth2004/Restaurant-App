import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { listKitchenOrders } from 'api/restaurant/orders.api';
import { isAbort } from 'api/http';
import { KITCHEN_NOTICE_TTL_MS } from 'config/constants';
import { EVENTS } from 'config/events';
import { useTimeouts } from 'hooks/time/useTimeouts';
import { playCancel, playNewOrder } from 'lib/browser/sound';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type {
  NewOrderEvent, OrderAdditionsEvent, OrderClosedEvent, OrderDeliveredEvent, OrderItemCancelledEvent,
  OrderRoundCancelledEvent, OrderUpdatedEvent, TablesMovedEvent,
} from 'types/core/realtime';
import type { AlertPrefs } from '../alerts/alert-prefs';
import { initialKitchen, kitchenReducer, TableMove } from './kitchen-state';

let seq = 0; // monotonic suffix: ids stay unique even when events land in the same millisecond
const noticeId = (prefix: string, orderId: string): string => `${prefix}-${orderId}-${Date.now()}-${++seq}`;

/** `alerts` only decides which chimes play; every order, addition, cancellation and move is still applied to the screen's data. */
export function useKitchenOrders(alerts: AlertPrefs) {
  const [state, dispatch] = useReducer(kitchenReducer, initialKitchen);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [moves, setMoves] = useState<TableMove[]>([]);
  const [tick, setTick] = useState(0);
  const latest = useRef(0);
  const later = useTimeouts();

  useEffect(() => {
    const id = ++latest.current;
    const ctrl = new AbortController();
    setLoading(true);
    listKitchenOrders(ctrl.signal)
      .then(orders => { if (id === latest.current) { dispatch({ type: 'loaded', orders }); setError(null); } })
      .catch((e: unknown) => { if (id === latest.current && !isAbort(e)) setError(e); })
      .finally(() => { if (id === latest.current) setLoading(false); });
    return () => ctrl.abort();
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  useRefetchOnReconnect(reload);

  const expire = useCallback((type: 'dismiss-addition' | 'dismiss-cancellation', id: string) => {
    later(() => dispatch({ type, id }), KITCHEN_NOTICE_TTL_MS);
  }, [later]);

  useSocketEvent<NewOrderEvent>(EVENTS.newOrder, ({ order }) => {
    if (alerts.newOrder) playNewOrder();
    dispatch({ type: 'order', order });
  });
  useSocketEvent<OrderUpdatedEvent>(EVENTS.orderUpdated, ({ order }) => {
    dispatch({ type: 'order', order });
  });
  useSocketEvent<OrderAdditionsEvent>(EVENTS.orderAdditions, d => {
    if (alerts.additions) playNewOrder();
    const addition = { id: noticeId('add', d.orderId), orderId: d.orderId, tableId: d.tableId, additions: d.additions, createdAt: d.createdAt };
    dispatch({ type: 'addition', addition });
    expire('dismiss-addition', addition.id);
  });
  // A round that was already delivered is not the kitchen's business any more: no "stop making" notice for it.
  useSocketEvent<OrderItemCancelledEvent>(EVENTS.orderItemCancelled, d => {
    if (d.orderStatus !== 'active') return;
    if (alerts.cancellations) playCancel();
    const cancellation = { id: noticeId('cancel-item', d.orderId), orderId: d.orderId, tableId: d.tableId, type: 'item' as const, items: [d.cancelledItem], createdAt: new Date().toISOString() };
    dispatch({ type: 'item-cancelled', cancellation, updatedOrder: d.updatedOrder ?? null });
    expire('dismiss-cancellation', cancellation.id);
  });
  useSocketEvent<OrderRoundCancelledEvent>(EVENTS.orderRoundCancelled, d => {
    if (d.orderStatus !== 'active') return;
    if (alerts.cancellations) playCancel();
    const cancellation = { id: noticeId('cancel-round', d.orderId), orderId: d.orderId, tableId: d.tableId, type: 'round' as const, items: d.cancelledItems, createdAt: new Date().toISOString() };
    dispatch({ type: 'round-cancelled', cancellation });
    expire('dismiss-cancellation', cancellation.id);
  });
  useSocketEvent<TablesMovedEvent>(EVENTS.tablesMoved, d => {
    const move = { id: noticeId('move', d.orderIds.join('-')), mode: d.mode, from: d.from.label, to: d.to.label, orderIds: d.orderIds, createdAt: d.createdAt };
    setMoves(list => [...list, move]);
    later(() => setMoves(list => list.filter(m => m.id !== move.id)), KITCHEN_NOTICE_TTL_MS);
  });
  useSocketEvent<OrderDeliveredEvent>(EVENTS.orderDelivered, ({ order }) => dispatch({ type: 'delivered', orderId: order.id }));
  // a paid parcel the kitchen is still making stays on the screen (its own order_updated carries the new state)
  useSocketEvent<OrderClosedEvent>(EVENTS.orderClosed, ({ orderId, kitchenPending }) => { if (!kitchenPending) dispatch({ type: 'delivered', orderId }); });

  const dismissMove = useCallback((id: string) => setMoves(list => list.filter(m => m.id !== id)), []);

  return { ...state, moves, dismissMove, loading, error, reload, dispatch };
}
