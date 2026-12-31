import { useCallback, useState } from 'react';
import { getInvoiceNumbers, setInvoiceNext } from 'api/restaurant/settings.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';

/** The invoice number the next bill gets, and moving it up (for a restaurant that continues numbering from another system). */
export function useInvoiceStart() {
  const numbers = useAsync(useCallback((signal: AbortSignal) => getInvoiceNumbers(signal), []));
  const [text, setText] = useState('');
  const { busy, run } = useToastAction();
  const value = Number(text);
  const ready = text.trim() !== '' && Number.isInteger(value) && value > 0 && numbers.data !== null && value > numbers.data.last;

  const save = async (): Promise<void> => {
    const ok = await run(() => setInvoiceNext(value), { success: 'Invoice numbering updated', failure: 'Could not change the invoice number' });
    if (ok) { setText(''); numbers.reload(); }
  };
  return { numbers: numbers.data, error: numbers.error, reload: numbers.reload, text, setText, ready, busy, save };
}
