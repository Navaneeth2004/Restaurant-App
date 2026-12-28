import { useCallback } from 'react';
import { getBillStyleChoice, listBillStyles, PARCEL_STANDARD, selectBillStyle, selectParcelBillStyle } from 'api/restaurant/billstyles.api';
import { submitBugReport } from 'api/office/support.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { collectDiagnostics } from 'lib/support/diagnostics';
import { useAuth } from 'state/auth/useAuth';
import type { AvailableBillStyle } from 'types/core/bill-style';

/** The styles this restaurant may see, picking one, and asking support to unlock a locked one (there is no payment yet: it is a ticket). */
export function useBillStyles() {
  const { user } = useAuth();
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

  const requestUnlock = (style: AvailableBillStyle): Promise<boolean> => run(() => submitBugReport({
    title: `Bill style unlock: ${style.name}`, description: `Please unlock the "${style.name}" bill style for our restaurant.`, steps: [],
    severity: 'low', category: 'subscription', diagnostics: collectDiagnostics(user, 'bill-styles'), screenshot: null,
  }), { success: 'Request sent. Support will get back to you.', failure: 'Could not send the request' });

  return { data, error, reload, busy, use, requestUnlock, parcelChoice: choice.data?.parcel ?? null, useForParcels, PARCEL_STANDARD };
}
