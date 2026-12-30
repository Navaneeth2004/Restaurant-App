import type { BillData } from 'lib/billing/bill-doc';
import { billDetailsOf, parcelToken } from 'lib/billing/details/bill-details';
import type { BillTotals } from 'lib/orders/bill/bill';
import type { MergedItem } from 'lib/orders/items/order-items';
import type { BillPaper, BillStyleSpec } from 'types/core/bill-style';
import type { Settings } from 'types/core/settings';
import type { BillJob } from 'types/restaurant/bill-print';
import type { Table } from 'types/restaurant/tables';
import type { PaymentForm } from './payment-input';

interface Input {
  settings: Settings; table: Table; form: PaymentForm; items: MergedItem[]; totals: BillTotals; sym: string; taxPercent: number;
  openedAt: string; dateStr: string; timeStr: string; look: { spec: BillStyleSpec | null; paper: BillPaper };
}

/** What a bill shows and what goes to the printer, from the same figures. `totals` is the server's bill. */
export function buildBill(i: Input): { billData: BillData; job: BillJob } {
  const { settings: s, table, form, items, totals, sym, taxPercent, dateStr, timeStr, look } = i;
  const billData: BillData = {
    name: s.restaurant_name, address: s.address, phone: s.phone, logoUrl: s.logo_url ?? '', footer: s.bill_footer,
    tableLabel: table.label, dateStr, timeStr, invoiceNo: null, customerName: form.customerName, customerPhone: form.customerPhone,
    customerGstin: form.customerGstin.trim(), items, totals, sym, taxPercent, details: billDetailsOf(s, i.openedAt), payAmount: totals.total,
    token: form.orderType === 'parcel' ? parcelToken(table.id) : null,
  };
  const gstin = billData.customerGstin;
  const job: BillJob = look.spec ? { paper: look.paper, spec: look.spec, data: billData, classic: null } : {
    paper: look.paper, spec: null, data: null,
    classic: {
      header: { name: s.restaurant_name, address: s.address, phone: s.phone, logoUrl: s.logo_url, tableLabel: table.label, dateStr, timeStr },
      items, totals, sym, taxPercent, footer: s.bill_footer,
      customerGstin: gstin || undefined, customerName: form.customerName || undefined, customerPhone: form.customerPhone || undefined,
    },
  };
  return { billData, job };
}
