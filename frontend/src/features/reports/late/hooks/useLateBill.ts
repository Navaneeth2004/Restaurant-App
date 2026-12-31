import { useCallback, useMemo, useState } from 'react';
import { listMenu } from 'api/restaurant/catalog.api';
import { addLateBill } from 'api/restaurant/orders.api';
import { listTables } from 'api/restaurant/tables.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { todayStr } from 'lib/format/local-time';
import { sumLines } from 'lib/format/money';
import { needsChoice } from 'lib/orders/items/item-options';
import { round2 } from 'lib/format/money';
import { parseNumber } from 'lib/input/input';
import type { SplitEntry } from 'lib/reports/payment';
import type { NewOrderItem, OrderType } from 'types/restaurant/orders';
import type { MenuItem } from 'types/restaurant/catalog';

export interface LateForm {
  tableId: string; orderType: OrderType; method: string; splits: SplitEntry[]; customerName: string; customerPhone: string; saleDate: string; reason: string;
}
const EMPTY: LateForm = { tableId: '', orderType: 'dine_in', method: 'cash', splits: [{ method: 'cash', amount: '' }, { method: 'upi', amount: '' }], customerName: '', customerPhone: '', saleDate: '', reason: '' };

/** "Add missed bill": what was sold (quantity per menu item), how it was paid, and why it was missed. Saving asks for the admin PIN. */
export function useLateBill(onSaved: () => void) {
  const [form, setForm] = useState<LateForm>(EMPTY);
  // priced like the sale would have been: on the price list of the chosen table (or the parcel list)
  const loadMenu = useCallback((s: AbortSignal) => listMenu(s, form.tableId || null, form.tableId ? undefined : form.orderType), [form.tableId, form.orderType]);
  const loadTables = useCallback((s: AbortSignal) => listTables(s), []);
  const menu = useAsync(loadMenu);
  const tables = useAsync(loadTables);
  const [qty, setQty] = useState<Record<number, number>>({});
  /** Items that need a portion, add-ons, a weight or a typed price: each one chosen in the picker is its own line. */
  const [picked, setPicked] = useState<NewOrderItem[]>([]);
  const [picking, setPicking] = useState<MenuItem | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const { busy, run } = useToastAction();

  const simple = useMemo(() => (menu.data ?? []).filter(m => !needsChoice(m) && (qty[m.id] ?? 0) > 0).map(m => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity: qty[m.id], note: '' })), [menu.data, qty]);
  const lines: NewOrderItem[] = useMemo(() => [...simple, ...picked], [simple, picked]);
  /** Before tax: GST (each item's own rate), discount and charges are worked out by the server when the bill is saved. */
  const subtotal = sumLines(lines);
  const patch = <K extends keyof LateForm>(key: K, value: LateForm[K]): void => setForm(f => ({ ...f, [key]: value }));
  const change = (id: number, delta: number): void => setQty(q => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + delta) }));
  /** What was paid in each way (split payment); the server checks that it adds up to the bill. */
  const parts = form.splits.map(s => ({ method: s.method, amount: round2(parseNumber(s.amount) ?? 0) })).filter(s => s.amount > 0);
  const splitOk = form.method !== 'split' || parts.length >= 2;
  const needsTable = form.orderType !== 'parcel';
  const canSave = !busy && (!needsTable || !!form.tableId) && lines.length > 0 && form.reason.trim().length >= 3 && splitOk;

  const save = async (pin: string): Promise<void> => {
    setPinOpen(false);
    const ok = await run(() => addLateBill({
      table_id: needsTable ? form.tableId : undefined, order_type: form.orderType, payment_method: form.method,
      payment_details: form.method === 'split' ? parts : undefined, pin, reason: form.reason.trim(),
      items: lines,
      customer_name: form.customerName.trim() || undefined, customer_phone: form.customerPhone.trim() || undefined, sale_date: form.saleDate || undefined,
    }), { success: 'Missed bill added', failure: 'Could not add the bill' });
    if (ok) onSaved();
  };
  return {
    form, patch, qty, change, lines, picked, subtotal, menu, tables, picking, startPicking: setPicking, addPicked: (l: NewOrderItem) => setPicked(p => [...p, l]),
    removePicked: (i: number) => setPicked(p => p.filter((_, k) => k !== i)), busy, canSave, needsTable, save, today: todayStr(),
    pinOpen, askPin: () => setPinOpen(true), closePin: () => setPinOpen(false),
  };
}
