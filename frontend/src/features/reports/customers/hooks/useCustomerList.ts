import { useCallback, useEffect, useState } from 'react';
import { createCustomer, searchCustomers, updateCustomer } from 'api/customers/customers.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { parseNumber } from 'lib/input/input';

const DELAY_MS = 250;

/** The customer accounts: search by name or phone, add a customer, change a credit limit (empty = no limit). */
export function useCustomerList() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  const list = useAsync(useCallback((signal: AbortSignal) => searchCustomers(q, signal), [q]));
  const { busy, run } = useToastAction();

  const add = async (name: string, phone: string, limit: string): Promise<boolean> => {
    const ok = await run(() => createCustomer({ name, phone: phone.trim() || undefined, credit_limit: limit.trim() ? parseNumber(limit) : null }), { success: 'Customer added', failure: 'Could not add the customer' });
    if (ok) list.reload();
    return ok;
  };
  const setLimit = async (id: number, name: string, limit: string): Promise<boolean> => {
    const ok = await run(() => updateCustomer(id, { name, credit_limit: limit.trim() ? parseNumber(limit) : null }), { success: 'Credit limit saved', failure: 'Could not save the limit' });
    if (ok) list.reload();
    return ok;
  };
  return { text, setText, rows: list.data, error: list.error, loading: list.loading, reload: list.reload, add, setLimit, busy };
}
