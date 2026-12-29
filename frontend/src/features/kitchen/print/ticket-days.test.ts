import type { PrintJob } from 'types/restaurant/print';
import { sampleTicket } from './ticket-text';
import { todaysJobs } from './ticket-days';

const job = (id: number, created_at: string, status: PrintJob['status']): PrintJob => (
  { id, kind: 'new', kitchen_id: null, status, duplicate: false, error: null, created_at, printed_at: null, ticket: sampleTicket('new') });
const now = new Date(2026, 11, 29, 15, 0);

test('only today is shown, but a failed ticket from an earlier day stays', () => {
  const jobs = [job(3, new Date(2026, 11, 29, 9, 0).toISOString(), 'printed'), job(2, new Date(2026, 11, 28, 20, 0).toISOString(), 'failed'), job(1, new Date(2026, 11, 28, 19, 0).toISOString(), 'printed')];
  const r = todaysJobs(jobs, now);
  expect(r.shown.map(j => j.id)).toEqual([3, 2]);
  expect(r.earlier).toBe(1);
});
