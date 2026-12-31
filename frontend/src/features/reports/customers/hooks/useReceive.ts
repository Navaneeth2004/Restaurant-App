import { useState } from 'react';
import { receiveMoney } from 'api/customers/customers.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { parseNumber } from 'lib/input/input';
import type { ReceiveMethod } from 'types/customers/customers';

/** Money handed over by a customer (dues paid, or an advance). An admin's or a supervisor's PIN approves it before it is saved. */
export function useReceive(customerId: number, onDone: () => void) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<ReceiveMethod>('cash');
  const [note, setNote] = useState('');
  const [askPin, setAskPin] = useState(false);
  const { busy, run } = useToastAction();
  const value = parseNumber(amount) ?? 0;

  const submit = async (pin: string): Promise<void> => {
    setAskPin(false);
    const ok = await run(() => receiveMoney(customerId, { amount: value, method, note: note.trim() || undefined, pin }), { success: 'Money recorded', failure: 'Could not record the money' });
    if (ok) onDone();
  };
  return { amount, setAmount, method, setMethod, note, setNote, askPin, setAskPin, busy, ready: value > 0, submit };
}
