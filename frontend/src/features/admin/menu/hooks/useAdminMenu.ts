import { useCallback, useMemo, useState } from 'react';
import { createMenuItem, deleteMenuItem, linkAddonGroups, listAddonGroups, listCategories, listMenu, reorderMenu, saveVariants, startOfDay, updateMenuItem } from 'api/restaurant/catalog.api';
import { listKitchens } from 'api/restaurant/kitchens.api';
import { EVENTS } from 'config/events';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import type { AddonGroup, Category, MenuItem } from 'types/restaurant/catalog';
import type { MenuExtras } from 'features/admin/menu/components/MenuItemModal';
import type { Kitchen } from 'types/restaurant/kitchens';
import { useReorderable } from '../../hooks/useReorderable';

const NO_ITEMS: MenuItem[] = [];
const NO_CATS: Category[] = [];
const NO_KITCHENS: Kitchen[] = [];
const NO_GROUPS: AddonGroup[] = [];

export function useAdminMenu() {
  const loadItems = useCallback((s: AbortSignal) => listMenu(s), []);
  const loadCats = useCallback((s: AbortSignal) => listCategories(s), []);
  const loadKitchens = useCallback((s: AbortSignal) => listKitchens(s), []);
  const items = useAsync(loadItems);
  const cats = useAsync(loadCats);
  const kitchens = useAsync(loadKitchens);
  const loadGroups = useCallback((s: AbortSignal) => listAddonGroups(s), []);
  const groups = useAsync(loadGroups);
  const { reload: reloadItems } = items;
  const { reload: reloadCats } = cats;
  const { reload: reloadKitchens } = kitchens;
  const { reload: reloadGroups } = groups;
  const reload = useCallback(() => { reloadItems(); reloadCats(); reloadKitchens(); reloadGroups(); }, [reloadItems, reloadCats, reloadKitchens, reloadGroups]);

  const order = useReorderable({ server: items.data ?? NO_ITEMS, reload });
  useSocketEvent(EVENTS.menuUpdated, order.onExternalChange);
  useSocketEvent(EVENTS.categoriesUpdated, order.onExternalChange);
  useSocketEvent(EVENTS.kitchensUpdated, order.onExternalChange);
  useRefetchOnReconnect(reload);

  const [filter, setFilter] = useState<'all' | number>('all');
  const shown = useMemo(() => (filter === 'all' ? order.items : order.items.filter(i => i.category_id === filter)), [order.items, filter]);
  const { busy, run } = useToastAction();
  const mutate = async (fn: () => Promise<unknown>, success: string, failure: string): Promise<boolean> => {
    const ok = await run(fn, { success, failure });
    if (ok) reload();
    return ok;
  };

  return {
    items: order.items, shown, categories: cats.data ?? NO_CATS, kitchens: kitchens.data ?? NO_KITCHENS, groups: groups.data ?? NO_GROUPS, filter, setFilter, busy, reload,
    loading: items.loading && items.data === null, error: items.error ?? cats.error,
    /** Reorders the visible (filtered) items. sort_order = category_id*10000 + position (kept from the old app; flagged). */
    onReorder: (next: MenuItem[]) => {
      const ids = new Set(next.map(i => i.id));
      const merged = [...next, ...order.items.filter(i => !ids.has(i.id))];
      return order.reorder(merged, () => reorderMenu(next.map((it, idx) => ({ id: it.id, sort_order: it.category_id * 10000 + idx }))));
    },
    toggle: (item: MenuItem) => {
      const fd = new FormData();
      fd.append('available', String(!item.available));
      return mutate(() => updateMenuItem(item.id, fd), item.available ? 'Marked sold out' : 'Available again', 'Could not change availability');
    },
    /** Saves the item, then its portions and the add-on groups it offers. */
    save: (fd: FormData, extras: MenuExtras, id?: number) => mutate(async () => {
      const saved = id === undefined ? await createMenuItem(fd) : await updateMenuItem(id, fd);
      await saveVariants(saved.id, extras.variants);
      await linkAddonGroups(saved.id, extras.groupIds);
    }, id === undefined ? 'Added' : 'Updated', id === undefined ? 'Could not add the item' : 'Could not update the item'),
    startDay: () => mutate(() => startOfDay(), 'Counts reset for the new day', 'Could not reset the counts'),
    remove: (id: number) => mutate(() => deleteMenuItem(id), 'Deleted', 'Could not delete — the item may be in an active order'),
  };
}
