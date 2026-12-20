import { useCallback, useEffect, useMemo, useState } from 'react';
import { countTickets, listTickets } from 'api/platform/root.api';
import { useAsync } from 'hooks/async/useAsync';
import { useDebouncedCallback } from 'hooks/async/useDebouncedCallback';
import type { TicketFilter } from 'types/office/root';

const SEARCH_DELAY_MS = 300;
export const TICKETS_PAGE = 25;

/**
 * Tickets with filters, one page at a time (the server pages and counts). The search box is applied after a short pause, so
 * typing does not fire a request per key; every filter change goes back to page 1.
 */
export function useTickets(restaurant: string) {
  const [status, setStatusRaw] = useState('active');
  const [severity, setSeverityRaw] = useState('');
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const applySearch = useDebouncedCallback((v: string) => { setQ(v); setPage(0); }, SEARCH_DELAY_MS);
  useEffect(() => { applySearch(draft); }, [draft, applySearch]);
  useEffect(() => { setPage(0); }, [restaurant]);
  const setStatus = useCallback((v: string) => { setStatusRaw(v); setPage(0); }, []);
  const setSeverity = useCallback((v: string) => { setSeverityRaw(v); setPage(0); }, []);

  const filter = useMemo<TicketFilter>(() => ({ status, severity, q, restaurant }), [status, severity, q, restaurant]);
  const load = useCallback((s: AbortSignal) => listTickets(filter, s, { limit: TICKETS_PAGE, offset: page * TICKETS_PAGE }), [filter, page]);
  const loadTotal = useCallback((s: AbortSignal) => countTickets(filter, s), [filter]);
  const list = useAsync(load);
  const total = useAsync(loadTotal);
  const { reload: reloadList } = list;
  const { reload: reloadTotal } = total;
  const reload = useCallback(() => { reloadList(); reloadTotal(); }, [reloadList, reloadTotal]);

  const count = total.data?.total ?? 0;
  return {
    ...list, reload, error: list.error ?? total.error,
    status, setStatus, severity, setSeverity, search: draft, setSearch: setDraft,
    page, setPage, total: count, pages: Math.max(1, Math.ceil(count / TICKETS_PAGE)),
  };
}
