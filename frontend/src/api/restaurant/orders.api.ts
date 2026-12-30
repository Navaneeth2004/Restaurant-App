import { request } from '../http';
import type { BillAdjustInput, BillQuote, BillEvent, BillMark, CancelApproval, DeletedRecord, LateBillInput, LateBillResult, NewOrderItem, Order, OrderType, PaymentEditInput, PaymentInput } from 'types/restaurant/orders';

const oid = (id: string) => encodeURIComponent(id);

export const listActiveOrders = (signal?: AbortSignal) => request<Order[]>('/orders/active', { signal });
/** The rounds the kitchen screen shows: still being made, plus paid parcels it has not handed over yet. */
export const listKitchenOrders = (signal?: AbortSignal) => request<Order[]>('/orders/kitchen', { signal });
export const listTableOrders = (tableId: string, signal?: AbortSignal) =>
  request<Order[]>(`/orders/table/${encodeURIComponent(tableId)}/all`, { signal });

/** ADDITIVE: send only this device's new items; the server merges. `requestId` makes a retry harmless (applied once). */
export interface SubmitExtras {
  /** What the waiter saw when the order was taken offline; the server refuses it if the table has since moved on. */
  expect?: { session_id: string | null; force?: boolean };
  timeoutMs?: number;
  /** Only the offline queue sets this. */
  fromQueue?: boolean;
}
export const submitOrder = (tableId: string, items: ReadonlyArray<NewOrderItem>, requestId?: string, extra: SubmitExtras = {}) =>
  request<Order>('/orders', {
    method: 'POST', json: { table_id: tableId, items, request_id: requestId, expect: extra.expect },
    timeoutMs: extra.timeoutMs, skipOfflineGuard: extra.fromQueue,
  });
export const directBill = (tableId: string, items: ReadonlyArray<NewOrderItem>, requestId?: string) =>
  request<Order>('/orders/direct-bill', { method: 'POST', json: { table_id: tableId, items, request_id: requestId } });

export const deliverOrder = (id: string, fromQueue = false) =>
  request<Order>(`/orders/${oid(id)}/deliver`, { method: 'PATCH', skipOfflineGuard: fromQueue });
/** One kitchen's part of the order is ready; `delivered` is true once every kitchen has said so. */
export const markOrderReady = (id: string, kitchenId: number) =>
  request<{ order: Order; delivered: boolean }>(`/orders/${oid(id)}/ready`, { method: 'PATCH', json: { kitchen_id: kitchenId } });
/** After the bill was printed the server wants the admin's approval (`approval`); before that it is not needed. */
export const cancelOrderItem = (orderId: string, itemId: number, approval?: CancelApproval) =>
  request<void>(`/orders/${oid(orderId)}/cancel-item`, { method: 'PATCH', json: { item_id: itemId, ...approval } });
export const cancelOrder = (orderId: string, approval?: CancelApproval) =>
  request<void>(`/orders/${oid(orderId)}/cancel`, { method: 'PATCH', json: approval });
/** Tells the server a bill was printed (an open visit is marked; a closed bill is a duplicate and gets a copy number). */
export const billPrinted = (orderId: string) => request<BillMark>(`/orders/${oid(orderId)}/bill-printed`, { method: 'POST' });
export const closeOrder = (id: string, p: PaymentInput) => request<void>(`/orders/${oid(id)}/close`, { method: 'PATCH', json: p });
/** Editing a paid bill needs the admin PIN (the server checks it again). */
export const updatePayment = (id: string, p: PaymentEditInput, pin: string) =>
  request<void>(`/orders/${oid(id)}/payment`, { method: 'PATCH', json: { ...p, pin } });

/** Moves a running visit to an empty table, or merges it into an occupied one. Only open rounds move. */
export const moveTable = (fromTableId: string, toTableId: string) =>
  request<{ mode: 'transfer' | 'merge'; from: { id: string; label: string }; to: { id: string; label: string } }>(
    '/orders/move-table', { method: 'POST', json: { from_table_id: fromTableId, to_table_id: toTableId } });

export const deleteRecords = (orderIds: string[], pin: string, reason: string) =>
  request<{ deleted_ids?: string[] }>('/orders/delete-records', { method: 'POST', json: { order_ids: orderIds, pin, reason } });
export const listDeletedRecords = (signal?: AbortSignal) => request<DeletedRecord[]>('/orders/log/deleted', { signal });

/** The permanent bill log: edits, deletions, late bills, reprints, cancels after printing, short payments. */
export const listBillChanges = (signal?: AbortSignal) => request<BillEvent[]>('/orders/log/changes', { signal });
export const listVisitEvents = (orderId: string, signal?: AbortSignal) => request<BillEvent[]>(`/orders/${oid(orderId)}/events`, { signal });
/** "Add missed bill": a sale that was never rung up, added as a new bill dated now (admin PIN and a reason). */
export const addLateBill = (input: LateBillInput) => request<LateBillResult>('/orders/late-bill', { method: 'POST', json: input });

/** The bill of an open visit as the server works it out (discount, charges, tax per rate). */
export const getBillQuote = (orderId: string, orderType: OrderType, signal?: AbortSignal) =>
  request<BillQuote>(`/orders/${oid(orderId)}/bill?order_type=${orderType}`, { signal });
export const adjustBill = (orderId: string, input: BillAdjustInput) =>
  request<BillQuote>(`/orders/${oid(orderId)}/adjust`, { method: 'PATCH', json: input });
