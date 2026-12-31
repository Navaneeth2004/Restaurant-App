export interface GstPeriod { from: string; to: string }
export interface TaxBucket { taxable_value: number; central_tax: number; state_ut_tax: number }
/** One GST rate of the period (a menu can have items at 5%, 18% ...). */
export interface RateBucket extends TaxBucket { rate: number }

/** A deleted invoice of the period (dates are as shown on the bill, DD/MM/YYYY). */
export interface CancelledInvoice { invoice_no: string; sold_on: string; deleted_on: string; deleted_by: string; reason: string }
export interface Gstr1Preview {
  period: GstPeriod; return_period: string; gstin: string; legal_name: string; state_name: string; state_code: string;
  sac_code: string;
  /** The CURRENT tax setting (each bill is filed at the rate it was closed with). */
  tax_rate: number;
  order_count: number; item_qty: number;
  b2cs: TaxBucket & { invoice_count: number };
  b2b: TaxBucket & { invoice_count: number; gstin_count: number };
  totals: TaxBucket & { total_tax: number; total_incl_tax: number };
  hsn_summary: { hsn_sc: string; desc: string; uqc: string; qty: number; taxable: number; central_tax: number; state_ut_tax: number }[];
  doc_issued: number;
  /** Invoices that were issued and then deleted in the period, with who deleted them and why. */
  cancelled_invoices: CancelledInvoice[];
  /** One bucket per GST rate, and what was sold outside GST (liquor ...: reported in the nil / non-GST table of the return). */
  rate_wise: RateBucket[];
  non_gst_value: number;
  /** Complimentary bills: not sales, so they are left out of the return. */
  complimentary: { count: number; value: number };
}

export interface ItcFigures { integrated_tax: number | null; central_tax: number | null; state_ut_tax: number | null; cess: number | null }
export interface Gstr3b {
  period: GstPeriod; gstin: string; legal_name: string; tax_rate: number; order_count: number;
  outward_taxable: {
    total_taxable_value: number; integrated_tax: number; central_tax: number; state_ut_tax: number; cess: number;
    total_tax: number; total_incl_tax: number;
  };
  itc_claimed: ItcFigures & { note: string };
  tax_paid: { integrated_tax: number; central_tax: number; state_ut_tax: number; cess: number };
  non_gst_outward: number;
  rate_wise: RateBucket[];
}

export interface Gstr9 {
  fy: string; period: GstPeriod; gstin: string; legal_name: string; state_name: string; sac_code: string;
  tax_rate: number; order_count: number; session_count: number;
  outward: {
    b2b_taxable: number; b2b_cgst: number; b2b_sgst: number; b2c_taxable: number; b2c_cgst: number; b2c_sgst: number;
    total_taxable: number; total_cgst: number; total_sgst: number; total_igst: number; total_cess: number; total_incl_tax: number;
  };
  tax_paid: { integrated_tax: number; central_tax: number; state_ut_tax: number; cess: number; total: number };
  itc_note: string;
  non_gst_value: number;
  rate_wise: { rate: number; taxable: number; cgst: number; sgst: number }[];
  hsn_summary: { hsn_sc: string; desc: string; uqc: string; qty: number; taxable: number; igst: number; cgst: number; sgst: number; cess: number }[];
  monthly_breakdown: { month: string; orders: number; sessions: number; taxable: number; cgst: number; sgst: number; tax: number }[];
}

export interface MenuImportResult {
  success: boolean; categories_added: number; items_added: number; items_skipped: number; images_imported?: number; kitchens_added?: number; groups_added?: number;
}

/** `POST /export/menu/sheet`: what a spreadsheet would add (a preview writes nothing). `skipped` and `warnings` list the first 100; rows are the sheet's own row numbers. */
export interface SheetReport {
  items_to_add: number; new_categories: string[]; skipped_count: number; warnings_count: number;
  skipped: { row: number; name: string; reason: string }[];
  warnings: { row: number; name: string; text: string }[];
}
export type SheetImportResult = SheetReport & MenuImportResult;

/** `POST /export/bill-styles/import`: `skipped` says why a style in the file was not added. A name that is already used gets a number. */
export interface BillStylesImportResult { success: boolean; added: number; renamed: number; skipped: string[] }

/** `GET /export/revenue` (JSON). Money is in the restaurant's currency; `revenue` is before tax. */
export interface RevenueVisit {
  id: string; session_id: string | null; table: string; order_type: 'dine_in' | 'parcel'; created_at: string; status: string;
  customer_name: string | null; customer_phone: string | null; customer_gstin: string | null;
  payment_method: string | null; split_details: { method: string; amount: number }[] | null; change_amount: number;
  subtotal: number; tax: number; total_incl_tax: number; amount_paid: number; diff_from_bill: number;
  items: { name: string; qty: number; price: number; note: string; subtotal: number }[];
}
export interface RevenueReport {
  generated_at: string; restaurant: string; period: GstPeriod;
  summary: {
    total_revenue_pretax: number; tax_collected: number; total_incl_tax: number; total_amount_paid: number;
    tax_percent: number; total_orders: number; total_items_sold: number; avg_order_value: number; currency: string;
  };
  order_type_breakdown: { type: 'dine_in' | 'parcel'; label: string; count: number; revenue: number }[];
  payment_breakdown: { method: string; count: number; revenue: number }[];
  daily_breakdown: { date: string; revenue: number; orders: number; items_sold: number; tax: number; total_incl_tax: number }[];
  top_items: { name: string; qty_sold: number; revenue: number }[];
  orders: RevenueVisit[];
}
