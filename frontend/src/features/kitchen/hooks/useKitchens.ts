import { useCallback } from 'react';
import { listKitchens } from 'api/restaurant/kitchens.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Kitchen } from 'types/restaurant/kitchens';

const NONE: Kitchen[] = [];

/**
 * The restaurant's kitchens, kept live. Empty while none are set up (the kitchen screen then works as a single kitchen).
 * `enabled` false asks nothing (a screen whose plan has no kitchen features must not provoke "feature off" refusals).
 */
export function useKitchens(enabled = true): Kitchen[] {
  const load = useCallback(async (s: AbortSignal): Promise<Kitchen[]> => (enabled ? listKitchens(s) : NONE), [enabled]);
  const { data, reload } = useAsync(load);
  useSocketEvent(EVENTS.kitchensUpdated, reload);
  useRefetchOnReconnect(reload);
  return data ?? NONE;
}
