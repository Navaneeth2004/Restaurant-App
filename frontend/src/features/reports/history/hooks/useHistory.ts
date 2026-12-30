import { useCallback, useEffect, useMemo, useState } from 'react';
import { getReportHistory } from 'api/office/reports.api';
import { REPORT_HISTORY_LIMIT } from 'config/constants';
import { useAsync } from 'hooks/async/useAsync';
import { useBusy } from 'hooks/async/useBusy';
import { parseTaxPercent } from 'lib/orders/bill/bill';
import { todayStr, validateRange } from 'lib/format/local-time';
import { sumLines } from 'lib/format/money';
import { groupVisits, Visit } from 'lib/orders/visits';
import { useSettings } from 'state/settings/useSettings';
import type { Order } from 'types/restaurant/orders';
import { matchesVisit } from './visit-search';

const NONE: Order[] = [];
interface Range { from: string; to: string }

/**
 * Closed visits for a date range. The From/To inputs are a draft: nothing is fetched until Search is pressed.
 * History is deliberately not live (rows appearing under the reader's finger is disorienting); it reloads after edits/deletes.
 */
export function useHistory() {
  const fallbackRate = parseTaxPercent(useSettings().tax_percent);
  const [draft, setDraft] = useState<Range>(() => ({ from: todayStr(), to: todayStr() }));
  const [applied, setApplied] = useState<Range>(draft);
  const [search, setSearch] = useState('');
  const rangeError = validateRange(draft.from, draft.to);

  const load = useCallback((s: AbortSignal) => getReportHistory(applied, s, REPORT_HISTORY_LIMIT), [applied]);
  const { data: first, loading, error, reload } = useAsync(load);
  const [older, setOlder] = useState<Order[]>(NONE);
  const [more, setMore] = useState(false);
  const [loadingOlder, run] = useBusy();
  const [olderError, setOlderError] = useState<unknown>(null);

  // a fresh search (or a reload after an edit) starts again from the newest page
  useEffect(() => { setOlder(NONE); setOlderError(null); setMore((first?.length ?? 0) >= REPORT_HISTORY_LIMIT); }, [first]);
  const data = useMemo(() => {
    if (!first) return first;
    const seen = new Set(first.map(o => o.id));
    return [...first, ...older.filter(o => !seen.has(o.id))];
  }, [first, older]);

  /** The next older page: rows closed at or before the oldest one shown (the repeats are dropped above). */
  const loadOlder = (): Promise<void | undefined> => run(async () => {
    const oldest = data?.[data.length - 1]?.closed_at;
    if (!oldest) return;
    try {
      const page = await getReportHistory(applied, undefined, REPORT_HISTORY_LIMIT, oldest);
      const known = new Set((data ?? []).map(o => o.id));
      const fresh = page.filter(o => !known.has(o.id));
      setOlder(o => [...o, ...fresh]);
      setMore(page.length >= REPORT_HISTORY_LIMIT && fresh.length > 0);
      setOlderError(null);
    } catch (e) { setOlderError(e); }
  });

  const apply = useCallback(() => {
    if (rangeError) return;
    if (draft.from === applied.from && draft.to === applied.to) reload();
    else setApplied(draft);
  }, [rangeError, draft, applied, reload]);
  const today = useCallback(() => {
    const t = todayStr();
    const r = { from: t, to: t };
    setDraft(r);
    if (applied.from === t && applied.to === t) reload(); else setApplied(r);
  }, [applied, reload]);

  const visits = useMemo<Visit[]>(() => groupVisits(data ?? NONE, fallbackRate), [data, fallbackRate]);
  const shown = useMemo(() => visits.filter(v => matchesVisit(v, search)), [visits, search]);
  const total = useMemo(() => sumLines(shown.map(v => ({ price: v.total, quantity: 1 }))), [shown]);

  return {
    draft, setDraft, rangeError, search, setSearch, apply, today, reload,
    visits, shown, total, loading, error: error ?? olderError, loaded: data !== null,
    /** The server returned as many rows as it may: older orders in the range are still to load. */
    more, loadOlder, loadingOlder,
    appliedRange: applied,
  };
}
