import { request } from '../http';
import type { BillJob, BillJobStatus } from 'types/restaurant/bill-print';
import type { PrintJob, PrintJobs, TicketKind, TicketRules } from 'types/restaurant/print';

const jid = (id: number) => encodeURIComponent(String(id));

/** The tickets of one kitchen's printer: those still waiting and the latest ones. `kitchenId` null = the only (or no) kitchen. */
export const listPrintJobs = (kitchenId: number | null, printing = false, signal?: AbortSignal) =>
  request<PrintJobs>('/print-jobs', { query: { kitchen_id: kitchenId, printing: printing ? 1 : undefined }, signal });
/** Takes a ticket so no other screen prints it; refused (409) when another screen already has it. */
export const claimPrintJob = (id: number) => request<PrintJob>(`/print-jobs/${jid(id)}/claim`, { method: 'POST' });
export const markPrinted = (id: number) => request<void>(`/print-jobs/${jid(id)}/printed`, { method: 'POST' });
export const markPrintFailed = (id: number, error: string) => request<void>(`/print-jobs/${jid(id)}/failed`, { method: 'POST', json: { error } });
export const reprintJob = (id: number) => request<PrintJob>(`/print-jobs/${jid(id)}/reprint`, { method: 'POST' });

/** The print helper installer on the server (the admin downloads it from /api/print-helper/download). */
export const helperInstaller = (signal?: AbortSignal) => request<{ available: boolean; version?: string; bytes?: number }>('/print-helper/info', { signal });

/** Print helpers connected (asked for work in the last 20 seconds): in all, and those with a bill printer. */
export const helperStatus = (signal?: AbortSignal) => request<{ online: number; bill: number }>('/print-jobs/helper', { signal });

/** Sends a customer bill to the print helper's bill printer; refused (409, code no_bill_printer) when none is connected. */
export const sendBillJob = (job: BillJob) => request<{ id: number }>('/print-jobs/bill', { method: 'POST', json: job });
export const billJobStatus = (id: number) => request<BillJobStatus>(`/print-jobs/bill/${jid(id)}`);
/** The bill page the print helper opens (it is the helper's own device that asks). */
export const getHelperBill = (id: string, signal?: AbortSignal) => request<BillJob>(`/helper/jobs/${encodeURIComponent(id)}/bill`, { signal });

/** Which kinds of ticket a kitchen prints (true = printed). */
export const getPrintRules = (kitchenId: number | null, signal?: AbortSignal) =>
  request<TicketRules>(kitchenId === null ? '/print-jobs/rules' : `/print-jobs/rules?kitchen_id=${kitchenId}`, { signal });
export const setPrintRule = (kitchenId: number | null, kind: TicketKind, on: boolean) =>
  request<TicketRules>('/print-jobs/rules', { method: 'PUT', json: { kitchen_id: kitchenId, kind, on } });

/** Tickets that did not print (failed, or waiting over a minute), for the waiter. */
export const listTicketProblems = (signal?: AbortSignal) => request<PrintJob[]>('/print-jobs/problems', { signal });
export const reprintProblem = (id: number) => request<PrintJob>(`/print-jobs/problems/${jid(id)}/reprint`, { method: 'POST' });
