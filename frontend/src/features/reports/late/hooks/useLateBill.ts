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
import type { OrderType } from 'types/restaurant/orders';

export interface LateForm {
  tableId: string; orderType: OrderType; method: string; splits: SplitEntry[]; customerName: string; customerPhone: string; saleDate: string; reason: string;
}
const EMPTY: LateForm = { tableId: '', orderType: 'dine_in', method: 'cash', splits: [{ method: 'cash', amount: '' }, { method: 'upi', amount: '' }], customerName: '', customerPhone: '', saleDate: '', reason: '' };

/** "Add missed bill": what was sold (quantity per menu item), how it was paid, and why it was missed. Saving asks for the admin PIN. */
export function useLateBill(onSaved: () => void) {
  const loadMenu = useCallback((s: AbortSignal) => listMenu(s), []);
  const loadTables = useCallback((s: AbortSignal) => listTables(s), []);
  const menuState = useAsync(loadMenu);
  /** Items that need a portion, an add-on, a weight or a typed price are rung up at the till, not added afterwards. */
  const menu = useMemo(() => ({ ...menuState, data: menuState.data?.filter(m => !needsChoice(m)) ?? null }), [menuState]);
  const tables = useAsync(loadTables);
  const [form, setForm] = useState<LateForm>(EMPTY);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [pinOpen, setPinOpen] = useState(false);
  const { busy, run } = useToastAction();

  const chosen = useMemo(() => (menu.data ?? []).filter(m => (qty[m.id] ?? 0) > 0).map(m => ({ item: m, quantity: qty[m.id] })), [menu.data, qty]);
  /** Before tax: GST (each item's own rate), discount and charges are worked out by the server when the bill is saved. */
  const subtotal = sumLines(chosen.map(c => ({ price: c.item.price, quantity: c.quantity })));
  const patch = <K extends keyof LateForm>(key: K, value: LateForm[K]): void => setForm(f => ({ ...f, [key]: value }));
  const change = (id: number, delta: number): void => setQty(q => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + delta) }));
  /** What was paid in each way (split payment); the server checks that it adds up to the bill. */
  const parts = form.splits.map(s => ({ method: s.method, amount: round2(parseNumber(s.amount) ?? 0) })).filter(s => s.amount > 0);
  const splitOk = form.method !== 'split' || parts.length >= 2;
  const needsTable = form.orderType !== 'parcel';
  const canSave = !busy && (!needsTable || !!form.tableId) && chosen.length > 0 && form.reason.trim().length >= 3 && splitOk;

  const save = async (pin: string): Promise<void> => {
    setPinOpen(false);
    const ok = await run(() => addLateBill({
      table_id: needsTable ? form.tableId : undefined, order_type: form.orderType, payment_method: form.method,
      payment_details: form.method === 'split' ? parts : undefined, pin, reason: form.reason.trim(),
      items: chosen.map(c => ({ menu_item_id: c.item.id, quantity: c.quantity })),
      customer_name: form.customerName.trim() || undefined, customer_phone: form.customerPhone.trim() || undefined, sale_date: form.saleDate || undefined,
    }), { success: 'Missed bill added', failure: 'Could not add the bill' });
    if (ok) onSaved();
  };
  return {
    form, patch, qty, change, chosen, subtotal, menu, tables, busy, canSave, needsTable, save, today: todayStr(),
    pinOpen, askPin: () => setPinOpen(true), closePin: () => setPinOpen(false),
  };
}
