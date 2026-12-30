import type { BillSummary, Order, OrderType, SplitPayment } from 'types/restaurant/orders';
import { billTotals } from 'lib/orders/bill/bill';
import { round2 } from 'lib/format/money';
import { isDirectBill, mergeItems, MergedItem } from 'lib/orders/items/order-items';
import { parseSplitDetails } from 'lib/reports/payment';

/** One dining visit = every kitchen round that shares a session. This is what the server bills, exports and reports. */
export interface Visit {
  key: string;
  tableId: string;
  orders: Order[];
  kitchenRounds: Order[];
  startedAt: string;
  items: MergedItem[];
  subtotal: number;
  /** The bill as the server worked it out (discount, charges, tax per rate); null on a row the server sent without one. */
  bill: BillSummary | null;
  /** Tax rate this visit was closed with. */
  rate: number;
  /** false = legacy row without a recorded rate: the current setting was used instead. */
  rateRecorded: boolean;
  tax: number;
  total: number;
  /** What was actually paid; the bill total when the server stored no amount. */
  amountPaid: number;
  paymentMethod: string | null;
  split: SplitPayment[];
  orderType: OrderType;
  customerName: string | null;
  customerPhone: string | null;
  customerGstin: string | null;
  editedAt: string | null;
  invoiceNo: number | null;
  /** Set on a bill that was added afterwards with "Add missed bill": why, and the day the sale really happened. */
  lateNote: { reason: string; saleDate: string | null } | null;
  /** Who took the first order and who closed the bill (null before names were recorded). */
  takenBy: string | null; closedBy: string | null;
}

function parseLateNote(raw: string | null | undefined): Visit['lateNote'] {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    const reason: unknown = typeof v === 'object' && v !== null ? Reflect.get(v, 'reason') : null;
    const day: unknown = typeof v === 'object' && v !== null ? Reflect.get(v, 'sale_date') : null;
    return { reason: typeof reason === 'string' ? reason : '', saleDate: typeof day === 'string' ? day : null };
  } catch { return null; }
}

/** Same key the backend uses to group a bill (services/billing/bills.js). Orders without a session are a visit of their own. */
export const visitKey = (o: Order): string => (o.session_id ? `${o.table_id}|${o.session_id}` : `single|${o.id}`);

const time = (iso: string): number => Date.parse(iso);

function newestValue<T>(newestFirst: ReadonlyArray<Order>, pick: (o: Order) => T | null | undefined): T | null {
  for (const o of newestFirst) {
    const v = pick(o);
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return null;
}

function buildVisit(rows: ReadonlyArray<Order>, fallbackRate: number): Visit {
  const orders = [...rows].sort((a, b) => time(a.created_at) - time(b.created_at));
  const newestFirst = [...orders].reverse();
  const first = orders[0];

  const snapshot = orders.find(o => typeof o.tax_percent_snapshot === 'number');
  const rate = snapshot && typeof snapshot.tax_percent_snapshot === 'number' ? snapshot.tax_percent_snapshot : fallbackRate;
  const items = mergeItems(orders.flatMap(o => o.items));
  const bill = orders.find(o => !!o.bill)?.bill ?? null;
  const { subtotal, tax, total } = bill ?? billTotals(round2(orders.reduce((s, o) => s + (o.total || 0), 0)), rate);
  const payer = newestFirst.find(o => !!o.payment_method) ?? null;
  const gstin = newestValue(newestFirst, o => o.customer_gstin?.trim());
  const edits = orders.map(o => o.edited_at).filter((v): v is string => !!v).sort();

  return {
    key: visitKey(first), tableId: first.table_id, orders, kitchenRounds: orders.filter(o => !isDirectBill(o)),
    startedAt: first.created_at, items, subtotal, bill, rate, rateRecorded: !!snapshot, tax, total,
    amountPaid: newestValue(newestFirst, o => o.amount_paid) ?? total,
    paymentMethod: payer ? payer.payment_method ?? null : null,
    split: payer && payer.payment_method === 'split' ? parseSplitDetails(payer.payment_details) : [],
    orderType: first.order_type === 'parcel' ? 'parcel' : 'dine_in',
    customerName: newestValue(newestFirst, o => o.customer_name),
    customerPhone: newestValue(newestFirst, o => o.customer_phone),
    customerGstin: gstin ? gstin.toUpperCase() : null,
    editedAt: edits.length ? edits[edits.length - 1] : null,
    invoiceNo: orders.find(o => typeof o.invoice_no === 'number')?.invoice_no ?? null,
    lateNote: parseLateNote(orders.find(o => !!o.late_note)?.late_note),
    takenBy: orders[0]?.created_by ?? null,
    closedBy: orders.find(o => !!o.closed_by)?.closed_by ?? null,
  };
}

/** Closed orders -> visits, newest visit first. Money comes from the server's per-order totals and the rate stored with the visit. */
export function groupVisits(orders: ReadonlyArray<Order>, fallbackRate: number): Visit[] {
  const groups = new Map<string, Order[]>();
  for (const o of orders) {
    const key = visitKey(o);
    const list = groups.get(key);
    if (list) list.push(o); else groups.set(key, [o]);
  }
  return Array.from(groups.values(), rows => buildVisit(rows, fallbackRate)).sort((a, b) => time(b.startedAt) - time(a.startedAt));
}
