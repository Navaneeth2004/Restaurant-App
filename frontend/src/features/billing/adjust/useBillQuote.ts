import { useCallback } from 'react';
import { getBillQuote } from 'api/restaurant/orders.api';
import { useAsync } from 'hooks/async/useAsync';
import type { BillQuote, OrderType } from 'types/restaurant/orders';

/**
 * The bill of the open visit as the SERVER works it out: discount, charges, tax per rate, total. Asked again when the order type changes
 * (packing and delivery charges depend on it) and after an admin changes the bill. `data` keeps the last answer while a new one loads.
 */
export function useBillQuote(orderId: string | undefined, orderType: OrderType): { quote: BillQuote | null; error: unknown; loading: boolean; reload: () => void } {
  const load = useCallback((signal: AbortSignal): Promise<BillQuote> => (
    orderId ? getBillQuote(orderId, orderType, signal) : Promise.reject(new Error('This table has no order to bill.'))
  ), [orderId, orderType]);
  const { data, error, loading, reload } = useAsync(load);
  return { quote: data, error, loading, reload };
}
