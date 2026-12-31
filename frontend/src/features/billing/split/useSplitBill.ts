import { useMemo, useState } from 'react';
import { splitCloseOrder } from 'api/restaurant/orders.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { ACCOUNT_METHOD } from 'config/payment';
import type { Customer } from 'types/customers/customers';
import type { Order, OrderType, SplitResult } from 'types/restaurant/orders';
import { complete, evenly, given, hasId, keyOf, left, MAX_GUESTS, MIN_GUESTS, partsOf, stepOf, type Shares, type SplitItem } from './split-input';

/** The split of one table's bill: how many bills, who gets what, how each pays; then the server closes them all at once. */
export function useSplitBill(orders: ReadonlyArray<Order>, orderType: OrderType) {
  const items = useMemo(() => orders.flatMap(o => o.items).filter(hasId), [orders]);
  const known = orders.every(o => o.items.every(hasId));
  const [guests, setGuests] = useState(MIN_GUESTS);
  const [shares, setShares] = useState<Shares>({});
  const [methods, setMethods] = useState<string[]>([]);
  const [customers, setCustomers] = useState<ReadonlyArray<Customer | null>>([]);
  const [askPin, setAskPin] = useState(false);
  const [result, setResult] = useState<SplitResult | null>(null);
  const { busy, run } = useToastAction();

  const move = (item: SplitItem, guest: number, dir: 1 | -1): void => setShares(prev => {
    const now = prev[keyOf(item.id, guest)] ?? 0;
    const next = Math.round((now + dir * stepOf(item)) * 1000) / 1000;
    const most = now + left(prev, item, guests);
    return { ...prev, [keyOf(item.id, guest)]: Math.min(Math.max(0, next), most) };
  });
  const pickMethod = (guest: number, method: string): void => setMethods(prev => Array.from({ length: MAX_GUESTS }, (_, g) => (g === guest ? method : prev[g] ?? 'cash')));
  const setCount = (n: number): void => { setGuests(Math.min(MAX_GUESTS, Math.max(MIN_GUESTS, n))); setShares({}); };
  const onAccount = Array.from({ length: guests }, (_, g) => g).filter(g => methods[g] === ACCOUNT_METHOD.key);
  const ready = known && complete(items, shares, guests) && onAccount.every(g => !!customers[g]);
  const pickCustomer = (guest: number, c: Customer | null): void => setCustomers(prev => Array.from({ length: MAX_GUESTS }, (_, g) => (g === guest ? c : prev[g] ?? null)));
  const lastId = orders[orders.length - 1]?.id;

  const submit = async (pin?: string): Promise<void> => {
    if (!lastId || !ready) return;
    const ids = customers.map(c => c?.id ?? null);
    await run(async () => { setResult(await splitCloseOrder(lastId, partsOf(items, shares, guests, methods, ids), orders.map(o => o.id), orderType, pin)); }, { failure: 'Could not split the bill' });
  };
  /** A part on a customer's account first needs an admin's or a supervisor's PIN. */
  const start = (): void => { if (onAccount.length > 0) setAskPin(true); else void submit(); };

  return {
    items, known, guests, setCount, shares, move, methods, pickMethod, share: () => setShares(evenly(items, guests)), clear: () => setShares({}),
    left: (item: SplitItem) => left(shares, item, guests), given: (item: SplitItem) => given(shares, item, guests), ready, busy, submit, start, result,
    customers, pickCustomer, askPin, closePin: () => setAskPin(false),
  };
}
