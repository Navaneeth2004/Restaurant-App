import { useState } from 'react';
import { deleteRecords } from 'api/restaurant/orders.api';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { useToastAction } from 'hooks/async/useToastAction';
import type { Visit } from 'lib/orders/visits';

/** Delete flow of one visit: explain → the reason → admin PIN → delete. The server re-checks the PIN. `onChanged` reloads the list. */
export function useVisitActions(visit: Visit, description: string, onChanged: () => void) {
  const { ask, dialog } = useConfirmAction();
  const [step, setStep] = useState<'reason' | 'pin' | null>(null);
  const [reason, setReason] = useState('');
  const { busy, run } = useToastAction();

  const askDelete = (): void => ask({
    title: 'Delete this record?', confirmLabel: 'Continue', danger: true,
    message: `${description}. It will be permanently removed from history, revenue and GST reports and cannot be restored. A record of the deletion, with your reason, is kept for ever in Reports → Deleted.`,
    action: async () => { setStep('reason'); },
  });
  const giveReason = (text: string): void => { setReason(text); setStep('pin'); };
  const remove = async (pin: string): Promise<void> => {
    setStep(null);
    const ok = await run(() => deleteRecords(visit.orders.map(o => o.id), pin, reason), { success: 'Record deleted', failure: 'Delete failed' });
    if (ok) onChanged();
  };
  return { dialog, step, giveReason, closeStep: () => setStep(null), askDelete, remove, busy };
}
