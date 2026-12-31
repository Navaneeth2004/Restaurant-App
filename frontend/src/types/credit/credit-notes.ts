export type RefundMethod = 'cash' | 'upi' | 'card' | 'cheque';

/** One line of a closed bill and how much of it can still be refunded. */
export interface CreditableItem {
  id: number; name: string; price: number; quantity: number; unit: string | null; addons: ReadonlyArray<{ name: string }>;
  refunded: number; left: number;
}

export interface CreditLine { item_id: number; name: string; price: number; quantity: number; unit: string | null }

/** A credit note as the server worked it out (its own number series, pointing at the invoice it corrects). */
export interface CreditNote {
  id: number; note_no: number; label: string; created_at: string; invoice_no: number; invoice_at: string | null;
  reason: string; refund_method: RefundMethod; by_name: string | null; approved_by: string | null; customer_gstin: string | null;
  lines: ReadonlyArray<CreditLine>; subtotal: number; discount: number; charges: number; taxable: number; non_gst: number; cgst: number; sgst: number; tax: number; total: number;
  customer_name: string | null; table_label: string | null;
}

export interface CreditInfo { invoice_no: number | null; credit_allowed: boolean; items: ReadonlyArray<CreditableItem>; notes: ReadonlyArray<CreditNote> }

export interface CreditNoteInput { items: ReadonlyArray<{ item_id: number; quantity: number }>; reason: string; refund_method: RefundMethod; pin: string }
