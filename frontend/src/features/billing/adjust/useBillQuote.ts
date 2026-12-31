import { useCallback, useState } from 'react';
import { isApiError } from 'api/errors';
import { getBillQuote } from 'api/restaurant/orders.api';
import { useAsync } from 'hooks/async/useAsync';
import { loadQuote, saveQuote } from 'lib/offline/quote/quote-cache';
import type { BillQuote, OrderType } from 'types/restaurant/orders';

/**
 * The bill of the open visit as the SERVER works it out: discount, charges, tax per rate, total. Asked again when the order type changes
 * (packing and delivery charges depend on it) and after an admin changes the bill. `data` keeps the last answer while a new one loads.
 * With no connection the copy saved when this exact bill was last worked out is used (`saved` = true): the payment is then sent later.
 * @param signature  the rounds and items the bill is built from (lib/offline/quote/quote-cache)
 */
export function useBillQuote(orderId: string | undefined, orderType: OrderType, signature: string): { quote: BillQuote | null; error: unknown; loading: boolean; saved: boolean; reload: () => void } {
  const [saved, setSaved] = useState(false);
  const load = useCallback(async (signal: AbortSignal): Promise<BillQuote> => {
    if (!orderId) throw new Error('This table has no order to bill.');
    try {
      const fresh = await getBillQuote(orderId, orderType, signal);
      setSaved(false);
      void saveQuote(signature, fresh);
      return fresh;
    } catch (e) {
      const copy = isApiError(e) && e.status === 0 ? await loadQuote(signature) : undefined;
      if (!copy) throw e;
      setSaved(true);
      return copy;
    }
  }, [orderId, orderType, signature]);
  const { data, error, loading, reload } = useAsync(load);
  return { quote: data, error, loading, saved, reload };
}
