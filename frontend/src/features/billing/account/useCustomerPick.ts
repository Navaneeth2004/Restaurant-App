import { useCallback, useEffect, useState } from 'react';
import { createCustomer, searchCustomers } from 'api/customers/customers.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { Customer } from 'types/customers/customers';

const DELAY_MS = 250;

/** Finds a customer account by name or phone (after a short pause in typing) and adds a new one. */
export function useCustomerPick(onPick: (c: Customer) => void) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const { busy, run } = useToastAction();
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  const found = useAsync(useCallback((signal: AbortSignal) => searchCustomers(q, signal), [q]));

  const add = (name: string, phone: string): Promise<boolean> => run(async () => {
    onPick(await createCustomer({ name, phone: phone.trim() || undefined }));
  }, { failure: 'Could not add the customer' });
  return { text, setText, results: found.data ?? [], loading: found.loading, add, busy };
}
