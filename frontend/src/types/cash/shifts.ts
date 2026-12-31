/** Cash put in or taken out of the drawer during a shift (a purchase from the till, a top-up). */
export interface CashMove { id: number; at: string; kind: 'in' | 'out'; amount: number; reason: string; by_name: string | null; approved_by: string | null }

/** One cash shift. The money figures of a running shift are worked out live; a closed shift keeps what was worked out when it closed. */
export interface Shift {
  id: number; opened_at: string; opened_by: string | null; opened_approved_by: string | null; opening_float: number;
  closed_at: string | null; closed_by: string | null; closed_approved_by: string | null;
  cash_sales: number | null; paid_in: number | null; paid_out: number | null;
  /** Cash customers handed over for their accounts and cash given back as refunds while the shift was open. */
  khata_cash: number | null; cash_refunds: number | null;
  /** What the drawer should hold, what was counted and the difference (counted - expected). */
  expected_cash: number | null; counted_cash: number | null; difference: number | null; note: string | null;
  moves: CashMove[];
}
