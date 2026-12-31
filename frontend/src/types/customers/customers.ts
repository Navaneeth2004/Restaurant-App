export type ReceiveMethod = 'cash' | 'upi' | 'card' | 'cheque';

/** A customer account. `balance` is signed: above zero they owe it, below zero it is an advance held for them. */
export interface Customer {
  id: number; name: string; phone: string | null; credit_limit: number | null; note: string | null; active: number; balance: number;
}

export interface LedgerEntry {
  id: number; at: string; kind: 'sale' | 'received'; amount: number; order_id: string | null; invoice_no: number | null;
  method: string | null; note: string | null; by_name: string | null; approved_by: string | null;
}

export interface CustomerLedger { customer: Customer; entries: ReadonlyArray<LedgerEntry> }

export interface CustomerInput { name: string; phone?: string; credit_limit?: number | null; note?: string; active?: boolean }

export interface ReceiveInput { amount: number; method: ReceiveMethod; note?: string; pin: string }
