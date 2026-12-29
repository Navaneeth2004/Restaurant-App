import type { PrintJob } from 'types/restaurant/print';

/** Is this moment on the same calendar day as `now`, by this screen's clock? */
export const isToday = (iso: string, now: Date = new Date()): boolean => new Date(iso).toDateString() === now.toDateString();

/** Today's tickets, plus any that failed on an earlier day (those still need someone). `earlier` = how many older tickets are hidden. */
export function todaysJobs(jobs: PrintJob[], now: Date = new Date()): { shown: PrintJob[]; earlier: number } {
  const shown = jobs.filter(j => j.status === 'failed' || isToday(j.created_at, now));
  return { shown, earlier: jobs.length - shown.length };
}
