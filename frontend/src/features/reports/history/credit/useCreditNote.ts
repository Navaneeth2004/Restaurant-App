import { useCallback, useState } from 'react';
import { creditInfo, issueCreditNote } from 'api/credit/credit-notes.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { CreditableItem, RefundMethod } from 'types/credit/credit-notes';
import { chosen, clampQty, guide, stepOf } from './credit-input';

/** The credit note form of one closed bill: what to refund, why and how; then the approval PIN; then the server issues the note. */
export function useCreditNote(orderId: string, onIssued: () => void) {
  const load = useCallback((s: AbortSignal) => creditInfo(orderId, s), [orderId]);
  const { data: info, error, reload } = useAsync(load);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<RefundMethod>('cash');
  const [askPin, setAskPin] = useState(false);
  const { busy, run } = useToastAction();

  const items = info?.items ?? [];
  const picked = chosen(items, qty);
  const set = (i: CreditableItem, q: number): void => setQty(prev => ({ ...prev, [i.id]: clampQty(i, q) }));
  const bump = (i: CreditableItem, dir: 1 | -1): void => set(i, (qty[i.id] ?? 0) + dir * stepOf(i));
  const all = (): void => setQty(Object.fromEntries(items.filter(i => i.left > 0).map(i => [i.id, i.left])));

  const ready = picked.length > 0 && reason.trim().length >= 3;
  const submit = async (pin: string): Promise<void> => {
    setAskPin(false);
    const ok = await run(() => issueCreditNote(orderId, { items: picked, reason: reason.trim(), refund_method: method, pin }), { success: 'Credit note issued', failure: 'Could not issue the credit note' });
    if (ok) onIssued();
  };

  return { info, error, reload, qty, bump, all, reason, setReason, method, setMethod, ready, askPin, setAskPin, submit, busy, estimate: guide(items, qty) };
}
