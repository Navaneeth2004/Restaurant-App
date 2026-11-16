import { useCallback, useMemo, useState } from 'react';
import { getAdvancedReport } from 'api/office/reports.api';
import type { Range } from 'api/office/export.api';
import { useAsync } from 'hooks/async/useAsync';
import { todayStr, validateRange } from 'lib/format/local-time';
import { addDays, computeInsights, fillDays, weekdayOf, weekdayStats } from 'lib/reports/revenue-insights';

export type Span = 7 | 30 | 90 | 'custom';
export const SPANS: ReadonlyArray<Span> = [7, 30, 90, 'custom'];

/** Advanced analytics for 7 / 30 / 90 days or a custom range. Not live: it loads on open, on a change and on Refresh. */
export function useAdvanced() {
  const [span, setSpan] = useState<Span>(30);
  const today = todayStr();
  const [custom, setCustom] = useState<Range>(() => ({ from: addDays(todayStr(), -29), to: todayStr() }));
  const range = useMemo<Range>(() => (span === 'custom' ? custom : { from: addDays(today, -(span - 1)), to: today }), [span, custom, today]);
  const rangeError = validateRange(range.from, range.to);

  const load = useCallback(async (s: AbortSignal) => (rangeError ? null : getAdvancedReport(range, s)), [range, rangeError]);
  const report = useAsync(load);

  const view = useMemo(() => {
    const d = report.data;
    if (!d) return null;
    const days = fillDays(d.daily, d.period.to, d.period.days);
    return { days, insights: computeInsights(days), weekdays: weekdayStats(days), endWeekday: weekdayOf(d.period.to) };
  }, [report.data]);

  return { span, setSpan, custom, setCustom, range, rangeError, view, ...report };
}
