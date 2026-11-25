import { useCallback } from 'react';
import { createNotification, listNotifications } from 'api/platform/notifications.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { NewNotification } from 'types/office/notifications';

/** The notifications root has sent, and sending a new one. */
export function useRootNotifications() {
  const load = useCallback((s: AbortSignal) => listNotifications(s), []);
  const list = useAsync(load);
  const { reload } = list;
  const { busy, run } = useToastAction();
  const create = useCallback((input: NewNotification) => run(async () => { await createNotification(input); reload(); },
    { success: 'Sent.', failure: 'Could not send it' }), [run, reload]);
  return { list, busy, create };
}
