import { useCallback } from 'react';
import { createBillStyle, deleteBillStyle, listBillStyles, updateBillStyle } from 'api/restaurant/billstyles.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { BillStyleInput } from 'types/office/bill-styles';

/** The restaurant's bill styles, plus create / edit / delete. `slug` null = a new style. */
export function useDesigner() {
  const load = useCallback((s: AbortSignal) => listBillStyles(s), []);
  const list = useAsync(load);
  const { reload } = list;
  const { busy, run } = useToastAction();

  const save = useCallback((slug: string | null, input: BillStyleInput) => run(async () => {
    if (slug === null) await createBillStyle(input); else await updateBillStyle(slug, input);
    reload();
  }, { success: 'Style saved.', failure: 'Could not save the style' }), [run, reload]);

  const remove = useCallback((slug: string) => run(async () => { await deleteBillStyle(slug); reload(); },
    { success: 'Style deleted.', failure: 'Could not delete the style' }), [run, reload]);

  return { list, busy, save, remove, reload };
}
