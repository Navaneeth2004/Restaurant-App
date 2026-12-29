import { useCallback } from 'react';
import { getBillStyleChoice, listBillStyles, PARCEL_STANDARD, selectBillStyle, selectParcelBillStyle } from 'api/restaurant/billstyles.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';

/** The restaurant's own styles and picking one for the bills (dine-in and parcel). */
export function useBillStyles() {
  const load = useCallback((s: AbortSignal) => listBillStyles(s), []);
  const { data, error, reload } = useAsync(load);
  const loadChoice = useCallback((s: AbortSignal) => getBillStyleChoice(s), []);
  const choice = useAsync(loadChoice);
  const { busy, run } = useToastAction();

  const use = (slug: string | null): Promise<boolean> => run(async () => { await selectBillStyle(slug); reload(); choice.reload(); },
    { success: slug ? 'Bill style changed' : 'Standard bill restored', failure: 'Could not change the bill style' });

  /** '' = the same style as the other bills, PARCEL_STANDARD = the standard bill, else a style's slug. */
  const useForParcels = (value: string): Promise<boolean> => run(async () => { await selectParcelBillStyle(value === '' ? null : value); choice.reload(); },
    { success: 'Parcel bill changed', failure: 'Could not change the parcel bill' });

  return { data, error, reload, busy, use, parcelChoice: choice.data?.parcel ?? null, useForParcels, PARCEL_STANDARD };
}
