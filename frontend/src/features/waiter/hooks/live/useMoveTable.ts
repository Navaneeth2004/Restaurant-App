import { useCallback } from 'react';
import { moveTable } from 'api/restaurant/orders.api';
import { errorMessage } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { useToast } from 'state/toast/useToast';
import type { Table } from 'types/restaurant/tables';

/** Moves the visit of one table to another (empty table: transfer; occupied table: merge). */
export function useMoveTable(onMoved: (to: Table) => void) {
  const [busy, run] = useBusy();
  const toast = useToast();
  const move = useCallback((from: Table, to: Table) => run(async () => {
    try {
      const r = await moveTable(from.id, to.id);
      toast(r.mode === 'merge' ? `${from.label} merged into ${to.label}` : `${from.label} moved to ${to.label}`, 'success');
      onMoved(to);
    } catch (e) { toast(errorMessage(e, 'Could not move the table'), 'error'); }
  }), [run, toast, onMoved]);
  return { busy, move };
}
