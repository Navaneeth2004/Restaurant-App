import { useCallback } from 'react';
import { getCurrentBillStyle } from 'api/restaurant/billstyles.api';
import { useAsync } from 'hooks/async/useAsync';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-style';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import type { CurrentBillStyle } from 'types/core/bill-style';
import { useBillStyleSheet } from './useBillStyleSheet';

/**
 * The look of the bill on screen: the restaurant's chosen style (or the standard one). Applies its CSS to the bill and
 * returns what the bill component needs: column wording, whether the logo shows, and the paper size to print on.
 */
export function useBillLook() {
  const { isOn } = useFeatures();
  const enabled = isOn(FEATURE.billStyles);
  const load = useCallback(async (s: AbortSignal): Promise<CurrentBillStyle | null> => (enabled ? getCurrentBillStyle(s) : null), [enabled]);
  const { data } = useAsync(load);
  const spec = data?.spec ?? null;
  useBillStyleSheet(spec, '.bill-print-area', true);
  const used = spec ?? DEFAULT_BILL_SPEC;
  return { labels: used.labels, showLogo: used.logo, paper: used.paper };
}
