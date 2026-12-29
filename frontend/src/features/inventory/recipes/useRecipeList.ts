import { useCallback } from 'react';
import { listRecipes } from 'api/restaurant/recipes.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { Dish } from 'types/restaurant/recipes';

const NONE: Dish[] = [];

/** The dishes with their cost and margin, best sellers first. */
export function useRecipeList() {
  const load = useCallback((s: AbortSignal) => listRecipes(s), []);
  const list = useAsync(load);
  const { reload } = list;
  useSocketEvent(EVENTS.inventoryUpdated, reload);
  useSocketEvent(EVENTS.menuUpdated, reload);
  useRefetchOnReconnect(reload);
  return { dishes: list.data?.dishes ?? NONE, coverage: list.data?.coverage ?? null, loading: list.loading && list.data === null, error: list.error, reload };
}
