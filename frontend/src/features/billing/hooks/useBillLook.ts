import { useCallback } from 'react';
import { getCurrentBillStyle } from 'api/restaurant/billstyles.api';
import { useAsync } from 'hooks/async/useAsync';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import type { CurrentBillStyle } from 'types/core/bill-style';
import { useBillStyleSheet } from './useBillStyleSheet';

/**
 * The look of a bill of this kind on screen: the restaurant's chosen style (parcels may have their own), or null for the standard bill. Applies the style's CSS to the
 * bill and returns the style plus the paper width to print on.
 */
export function useBillLook(kind: 'dine_in' | 'parcel' = 'dine_in') {
  const { isOn } = useFeatures();
  const enabled = isOn(FEATURE.billStyles);
  const load = useCallback(async (s: AbortSignal): Promise<CurrentBillStyle | null> => (enabled ? getCurrentBillStyle(kind, s) : null), [enabled, kind]);
  const { data } = useAsync(load);
  const spec = data?.spec ?? null;
  useBillStyleSheet(spec, '.bill-print-area', true);
  return { spec, paper: spec?.paper ?? '58mm' };
}