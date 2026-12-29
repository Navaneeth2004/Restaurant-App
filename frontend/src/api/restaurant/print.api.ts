import { request } from '../http';
import type { PrintJob, PrintJobs, TicketKind, TicketRules } from 'types/restaurant/print';

const jid = (id: number) => encodeURIComponent(String(id));

/** The tickets of one kitchen's printer: those still waiting and the latest ones. `kitchenId` null = the only (or no) kitchen. */
export const listPrintJobs = (kitchenId: number | null, signal?: AbortSignal) =>
  request<PrintJobs>(kitchenId === null ? '/print-jobs' : `/print-jobs?kitchen_id=${kitchenId}`, { signal });
/** Takes a ticket so no other screen prints it; refused (409) when another screen already has it. */
export const claimPrintJob = (id: number) => request<PrintJob>(`/print-jobs/${jid(id)}/claim`, { method: 'POST' });
export const markPrinted = (id: number) => request<void>(`/print-jobs/${jid(id)}/printed`, { method: 'POST' });
export const markPrintFailed = (id: number, error: string) => request<void>(`/print-jobs/${jid(id)}/failed`, { method: 'POST', json: { error } });
export const reprintJob = (id: number) => request<PrintJob>(`/print-jobs/${jid(id)}/reprint`, { method: 'POST' });

/** Which kinds of ticket a kitchen prints (true = printed). */
export const getPrintRules = (kitchenId: number | null, signal?: AbortSignal) =>
  request<TicketRules>(kitchenId === null ? '/print-jobs/rules' : `/print-jobs/rules?kitchen_id=${kitchenId}`, { signal });
export const setPrintRule = (kitchenId: number | null, kind: TicketKind, on: boolean) =>
  request<TicketRules>('/print-jobs/rules', { method: 'PUT', json: { kitchen_id: kitchenId, kind, on } });
