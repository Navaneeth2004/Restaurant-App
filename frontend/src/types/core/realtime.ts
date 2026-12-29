import type { Order, OrderItem } from '../restaurant/orders';

export interface EmptiedOrder { id: string; table_id: string; items: [] }

export interface NewOrderEvent { order: Order }
export interface OrderUpdatedEvent { order: Order; isNew?: boolean }
export interface OrderAdditionsEvent { orderId: string; tableId: string; additions: OrderItem[]; createdAt: string }
export interface OrderDeliveredEvent { order: Order }
/** `kitchenPending`: a paid parcel the kitchen is still making; kitchen screens keep it. */
export interface OrderClosedEvent { orderId: string; tableId: string; kitchenPending?: boolean }
export interface OrderItemCancelledEvent {
  orderId: string; tableId: string; cancelledItem: OrderItem; orderStatus: string; tableNowEmpty?: boolean;
  /** The full round, or just `{ id, table_id, items: [] }` when the cancelled item was its last one. */
  updatedOrder: Order | EmptiedOrder;
}
export interface OrderRoundCancelledEvent {
  orderId: string; tableId: string; cancelledItems: OrderItem[]; orderStatus: string; tableNowEmpty?: boolean;
}
/** A visit moved to an empty table ('transfer') or joined the visit of an occupied one ('merge'). `orderIds` are the moved rounds. */
export interface TablesMovedEvent {
  mode: 'transfer' | 'merge'; from: { id: string; label: string }; to: { id: string; label: string }; orderIds: string[]; createdAt: string;
}
/** A kitchen ticket (KOT) is waiting to be printed; `kitchenId` is null for the only (or no) kitchen. */
export interface PrintJobEvent { id: number; kitchenId: number | null }
export interface BillRequestedEvent { tableId: string; tableLabel: string }
