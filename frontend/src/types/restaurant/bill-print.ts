import type { BillData } from 'lib/billing/bill-doc';
import type { BillTotals } from 'lib/orders/bill';
import type { MergedItem } from 'lib/orders/order-items';
import type { BillPaper, BillStyleSpec } from 'types/core/bill-style';

/** The standard (unstyled) bill: the header and the item table, with the figures they show. */
export interface ClassicBill {
  header: { name: string; address: string; phone: string; logoUrl: string | null | undefined; tableLabel: string; dateStr: string; timeStr: string };
  items: ReadonlyArray<MergedItem>; totals: BillTotals; sym: string; taxPercent: number; footer: string;
  customerGstin?: string; customerName?: string; customerPhone?: string;
}

/** A bill sent to the print helper: what the bill screen shows, as data. A styled bill has `spec` and `data`; the standard bill has `classic`. */
export interface BillJob { paper: BillPaper; spec: BillStyleSpec | null; data: BillData | null; classic: ClassicBill | null }

export interface BillJobStatus { id: number; status: 'pending' | 'claimed' | 'printed' | 'failed'; error: string | null }
