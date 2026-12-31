import { request } from '../http';
import type { CreditInfo, CreditNote, CreditNoteInput } from 'types/credit/credit-notes';

/** What can still be refunded on a closed bill, and the credit notes already issued for it. */
export const creditInfo = (orderId: string, signal?: AbortSignal) => request<CreditInfo>(`/orders/${encodeURIComponent(orderId)}/credit-notes`, { signal });

/** An admin's or a supervisor's PIN approves it; the server checks the PIN and works out the figures. */
export const issueCreditNote = (orderId: string, input: CreditNoteInput) =>
  request<CreditNote>(`/orders/${encodeURIComponent(orderId)}/credit-note`, { method: 'POST', json: input });
