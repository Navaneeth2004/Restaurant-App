import { useCallback, useState } from 'react';
import { errorMessage } from 'api/errors';
import { useToast } from 'state/toast/useToast';
import { useIsMounted } from 'hooks/time/useIsMounted';

/**
 * Runs "this card is done" for one order (deliver it, or mark one kitchen's part ready). A single id is tracked, so two
 * different orders can't be double-fired from the same card.
 */
export function useDeliver(run: (orderId: string) => Promise<void>, success: string) {
  const [deliveringId, setDeliveringId] = useState<string | null>(null);
  const toast = useToast();
  const mounted = useIsMounted();

  const deliver = useCallback(async (orderId: string) => {
    if (deliveringId) return;
    setDeliveringId(orderId);
    try {
      await run(orderId);
      toast(success, 'success');
    } catch (e) {
      toast(errorMessage(e, 'Could not update the order'), 'error');
    } finally {
      if (mounted()) setDeliveringId(null);
    }
  }, [deliveringId, run, success, toast, mounted]);

  return { deliveringId, deliver };
}
