import { useCallback } from 'react';
import { createBillStyle, deleteBillStyle, listBillStyles, setBillStyleRules, updateBillStyle } from 'api/platform/billstyles.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { BillStyleInput, StyleRule } from 'types/office/bill-styles';

/** The bill styles with their rules, plus create / edit / delete / set the rules. `slug` null = a new style; rules slug `_all` = every style. */
export function useRootBillStyles() {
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

  const saveRules = useCallback((slug: string, rules: StyleRule[]) => run(async () => { await setBillStyleRules(slug, rules); reload(); },
    { success: 'Access saved.', failure: 'Could not save the access rules' }), [run, reload]);

  return { list, busy, save, remove, saveRules };
}
