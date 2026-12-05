import { useCallback } from 'react';
import { listKitchens } from 'api/restaurant/kitchens.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Kitchen } from 'types/restaurant/kitchens';

const NONE: Kitchen[] = [];

/** The restaurant's kitchens, kept live. Empty while none are set up (the kitchen screen then works as a single kitchen). */
export function useKitchens(): Kitchen[] {
  const load = useCallback((s: AbortSignal) => listKitchens(s), []);
  const { data, reload } = useAsync(load);
  useSocketEvent(EVENTS.kitchensUpdated, reload);
  useRefetchOnReconnect(reload);
  return data ?? NONE;
}
