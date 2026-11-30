import { useCallback, useEffect, useState } from 'react';
import { rootAudit, rootAuditCount } from 'api/platform/root.api';
import { useAsync } from 'hooks/async/useAsync';
import { useDebouncedCallback } from 'hooks/async/useDebouncedCallback';
import type { AuditSource } from 'types/office/audit';

export const AUDIT_PAGE = 50;
const SEARCH_DELAY_MS = 300;

/** One page of the log at a time, plus how many entries match, so the page numbers can be drawn. */
export function useAudit() {
  const [source, setSourceState] = useState<AuditSource>('all');
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const applySearch = useDebouncedCallback((v: string) => { setQ(v); setPage(0); }, SEARCH_DELAY_MS);
  useEffect(() => { applySearch(draft); }, [draft, applySearch]);

  const load = useCallback((s: AbortSignal) => rootAudit({ q, source, limit: AUDIT_PAGE, offset: page * AUDIT_PAGE }, s), [q, source, page]);
  const loadTotal = useCallback((s: AbortSignal) => rootAuditCount({ q, source }, s), [q, source]);
  const list = useAsync(load);
  const total = useAsync(loadTotal);
  const { reload: reloadList } = list;
  const { reload: reloadTotal } = total;
  const reload = useCallback(() => { reloadList(); reloadTotal(); }, [reloadList, reloadTotal]);
  const setSource = useCallback((s: AuditSource) => { setSourceState(s); setPage(0); }, []);

  const count = total.data?.total ?? 0;
  return {
    data: list.data, error: list.error ?? total.error, loading: list.loading, reload,
    source, setSource, search: draft, setSearch: setDraft, page, setPage,
    rows: list.data ?? [], total: count, pages: Math.max(1, Math.ceil(count / AUDIT_PAGE)),
  };
}
