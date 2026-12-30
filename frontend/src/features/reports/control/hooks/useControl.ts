import { useCallback, useState } from 'react';
import { getControlReport } from 'api/office/reports.api';
import { useAsync } from 'hooks/async/useAsync';
import { todayStr, validateRange } from 'lib/format/local-time';

interface Range { from: string; to: string }

/** The control report for a date range. The From/To inputs are a draft: nothing is fetched until Search is pressed. */
export function useControl() {
  const [draft, setDraft] = useState<Range>(() => ({ from: todayStr(), to: todayStr() }));
  const [applied, setApplied] = useState<Range>(draft);
  const load = useCallback((s: AbortSignal) => getControlReport(applied, s), [applied]);
  const { data, loading, error, reload } = useAsync(load);
  const rangeError = validateRange(draft.from, draft.to);
  const today = (): void => { const t = { from: todayStr(), to: todayStr() }; setDraft(t); setApplied(t); };
  return {
    draft, setFrom: (from: string) => setDraft(d => ({ ...d, from })), setTo: (to: string) => setDraft(d => ({ ...d, to })),
    search: () => { if (!rangeError) setApplied(draft); }, today, rangeError, rows: data?.staff ?? null, loading, error, reload,
  };
}
