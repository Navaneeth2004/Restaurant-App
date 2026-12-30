import { useState } from 'react';
import { checkApprover } from 'api/access/staff.api';
import { errorMessage } from 'api/errors';
import { adjustBill } from 'api/restaurant/orders.api';
import { useBusy } from 'hooks/async/useBusy';
import { useToast } from 'state/toast/useToast';
import type { OrderType } from 'types/restaurant/orders';
import type { AdjustChange, AdjustKind } from './AdjustDialog';

export type Step = { at: 'form'; kind: AdjustKind } | { at: 'pin'; change: AdjustChange } | null;

/** The approved changes to an open bill: ask what and why, then the PIN of an admin or a supervisor, then send it. */
export function useAdjust(orderId: string | undefined, orderType: OrderType, onChanged: () => void) {
  const [step, setStep] = useState<Step>(null);
  const [busy, run] = useBusy();
  const toast = useToast();

  const approve = (pin: string): void => {
    const at = step;
    if (!orderId || !at || at.at !== 'pin') return;
    void run(async () => {
      try {
        await adjustBill(orderId, { ...at.change, pin, order_type: orderType });
        toast('Bill updated and saved in the bill log', 'success');
        setStep(null);
        onChanged();
      } catch (e) { toast(errorMessage(e, 'Could not change the bill'), 'error'); setStep(null); }
    });
  };
  return {
    step, busy, verify: checkApprover, approve, cancel: () => setStep(null),
    ask: (kind: AdjustKind) => setStep({ at: 'form', kind }),
    toPin: (change: AdjustChange) => setStep({ at: 'pin', change }),
    /** Taking a change back needs the PIN but no reason. */
    remove: (change: AdjustChange) => setStep({ at: 'pin', change: { ...change, reason: '' } }),
  };
}
