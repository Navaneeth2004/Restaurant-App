import { useEffect, useMemo, useState } from 'react';

/**
 * Pages of an already loaded list. `resetKey` sends the reader back to page 1 when the list is searched or filtered;
 * a page that no longer exists (after deleting rows) falls back to the last one.
 */
export function usePaging<T>(items: ReadonlyArray<T>, perPage: number, resetKey: string) {
  const [requested, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [resetKey]);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const page = Math.min(requested, pages - 1);
  const slice = useMemo(() => items.slice(page * perPage, (page + 1) * perPage), [items, page, perPage]);
  return { page, setPage, pages, slice, total: items.length, perPage };
}
