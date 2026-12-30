import { formatMoney } from 'lib/format/money';
import type { BillEvent, BillEventKind, CompCategory } from 'types/restaurant/orders';

export const EVENT_LABEL: Record<BillEventKind, string> = {
  print: 'Bill printed', reprint: 'Bill printed again (duplicate)', edit: 'Payment edited', delete: 'Visit deleted',
  late_entry: 'Missed bill added', cancel: 'Order or item cancelled', cancel_after_print: 'Cancelled after the bill was printed', short_paid: 'Paid less than the bill',
  discount: 'Discount given', charges_waived: 'Charges waived', complimentary: 'Made complimentary',
};

export const COMP_LABEL: Record<CompCategory, string> = {
  owner: 'Owner', staff_meal: 'Staff meal', guest_recovery: 'Guest recovery', promotion: 'Promotion', other: 'Other',
};
export const COMP_CATEGORIES: ReadonlyArray<CompCategory> = ['owner', 'staff_meal', 'guest_recovery', 'promotion', 'other'];
export function compLabel(category: string): string {
  const known = COMP_CATEGORIES.find(c => c === category);
  return known ? COMP_LABEL[known] : category;
}

function discountText(d: unknown, sym: string): string {
  if (field(d, 'removed')) return 'Discount removed';
  const value = field(d, 'value');
  if (typeof value !== 'number') return '';
  return field(d, 'type') === 'percent' ? `${value}% off` : `${formatMoney(value, sym)} off`;
}

const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null;
const field = (o: unknown, key: string): unknown => (isObject(o) ? Reflect.get(o, key) : undefined);
const text = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const money = (v: unknown, sym: string): string => (typeof v === 'number' ? formatMoney(v, sym) : '—');

const EDIT_FIELDS: ReadonlyArray<{ key: string; label: string; money?: true }> = [
  { key: 'method', label: 'Payment' }, { key: 'amount_paid', label: 'Paid', money: true }, { key: 'order_type', label: 'Order type' },
  { key: 'customer_name', label: 'Customer' }, { key: 'customer_phone', label: 'Phone' }, { key: 'customer_gstin', label: 'GSTIN' },
];

/** "Payment: cash → upi · Paid: ₹50.00 → ₹40.00": only what changed. */
function editChanges(detail: unknown, sym: string): string {
  const show = (v: unknown, asMoney?: true): string => (asMoney ? money(v, sym) : text(v) ?? '—');
  return EDIT_FIELDS.flatMap(f => {
    const before = field(field(detail, 'before'), f.key);
    const after = field(field(detail, 'after'), f.key);
    return before === after ? [] : [`${f.label}: ${show(before, f.money)} → ${show(after, f.money)}`];
  }).join(' · ');
}

function cancelledItems(detail: unknown): string {
  const items = field(detail, 'items');
  if (!Array.isArray(items)) return '';
  return items.map((i: unknown) => `${field(i, 'quantity') ?? 1}× ${text(field(i, 'name')) ?? 'item'}`).join(', ');
}

/** One line of figures for an event, or ''. */
export function eventSummary(e: BillEvent, sym: string): string {
  const d = e.detail;
  switch (e.kind) {
    case 'print': return `Bill total ${money(field(d, 'total'), sym)}`;
    case 'reprint': return `Copy ${field(d, 'copy') ?? ''}`.trim();
    case 'edit': return editChanges(d, sym);
    case 'delete': return `Bill total ${money(field(d, 'bill_total'), sym)}`;
    case 'late_entry': return `Bill total ${money(field(d, 'total'), sym)}${text(field(d, 'sale_date')) ? ` · sale was on ${text(field(d, 'sale_date'))}` : ''}`;
    case 'cancel': case 'cancel_after_print': return `${cancelledItems(d)}${typeof field(d, 'value') === 'number' ? ` (${money(field(d, 'value'), sym)})` : ''}`;
    case 'short_paid': return `Paid ${money(field(d, 'paid'), sym)} of ${money(field(d, 'total'), sym)}`;
    case 'discount': return discountText(d, sym);
    case 'charges_waived': return field(d, 'waived') ? 'Packing / service / delivery charges removed' : 'Charges put back';
    case 'complimentary': return field(d, 'removed') ? 'Complimentary removed' : compLabel(text(field(d, 'category')) ?? '');
    default: return '';
  }
}

/** Events that deserve the owner's eye (the rest are routine). */
export const isAlert = (k: BillEventKind): boolean => k === 'cancel_after_print' || k === 'short_paid' || k === 'delete' || k === 'edit' || k === 'late_entry' || k === 'discount' || k === 'complimentary';
