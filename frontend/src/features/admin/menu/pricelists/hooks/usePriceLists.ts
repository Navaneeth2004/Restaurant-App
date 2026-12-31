import { useCallback } from 'react';
import { createPriceList, deletePriceList, listPriceLists, renamePriceList, setParcelList, setTableList } from 'api/restaurant/pricelists.api';
import { listTables } from 'api/restaurant/tables.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { PriceList } from 'types/restaurant/pricelists';

/** The price lists, which list each table and parcel orders use, and changing them. */
export function usePriceLists() {
  const lists = useAsync(useCallback((s: AbortSignal) => listPriceLists(s), []));
  const tables = useAsync(useCallback((s: AbortSignal) => listTables(s), []));
  const { busy, run } = useToastAction();
  const { reload: reloadLists } = lists;
  const { reload: reloadTables } = tables;

  const act = useCallback(async (fn: () => Promise<unknown>, failure: string, success?: string): Promise<boolean> => {
    const ok = await run(fn, { failure, success });
    if (ok) { reloadLists(); reloadTables(); }
    return ok;
  }, [run, reloadLists, reloadTables]);

  return {
    data: lists.data, tables: tables.data ?? [], error: lists.error ?? tables.error, loading: lists.loading || tables.loading, busy,
    reload: () => { reloadLists(); reloadTables(); },
    create: (name: string) => act(() => createPriceList(name), 'Could not add the price list', 'Price list added'),
    rename: (l: PriceList, name: string) => act(() => renamePriceList(l.id, name), 'Could not rename the price list'),
    remove: (l: PriceList) => act(() => deletePriceList(l.id), 'Could not delete the price list', 'Price list deleted'),
    setParcel: (id: number | null) => act(() => setParcelList(id), 'Could not change the parcel prices'),
    setTable: (tableId: string, id: number | null) => act(() => setTableList(tableId, id), 'Could not change the table'),
  };
}
