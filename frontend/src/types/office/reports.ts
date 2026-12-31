export interface TopItem { name: string; total_qty: number; total_rev: number }
export interface ReportSummary {
  revenue: number; ordersCount: number; activeOrders: number; occupiedTables: number; topItems: TopItem[];
  /** Money customers paid into their accounts today. Received, not sold, so it is not in `revenue`. */
  collected?: { total: number; count: number; byMethod: { method: string; total: number; count: number }[] };
}
export interface RevenueDay { day: string; revenue: number; orders: number }

/** `GET /reports/advanced`: one period and the equally long period before it. Money is before tax. */
export interface PeriodSummary { revenue: number; visits: number; avg_bill: number; avg_minutes: number | null }
export interface ShareRow { name: string; qty: number; revenue: number; share: number }
export interface HeatCell { weekday: number; hour: number; visits: number }
export interface AdvancedReport {
  period: { from: string; to: string; days: number };
  previous: { from: string; to: string };
  current: PeriodSummary; prior: PeriodSummary;
  daily: RevenueDay[]; heatmap: HeatCell[];
  /** Every item sold, best first. */
  items: ShareRow[];
  categories: ShareRow[];
  payments: { method: string; count: number; revenue: number }[];
  types: { type: 'dine_in' | 'parcel'; count: number; revenue: number }[];
}

/** A count and the money it was worth. */
export interface CountValue { count: number; value: number }
/** What went through one person's hands in a period (the control report). */
export interface ControlRow {
  name: string; orders: number; bills: number; taken: number;
  cancels: CountValue; discounts: CountValue; complimentary: CountValue; short_payments: CountValue;
  edits: number; deletes: number; reprints: number; late_entries: number; approvals: number;
  /** Cancels + discounts + free bills + short payments, and that as a share of the money taken (null when nothing was taken). */
  given_away: number; given_away_pct: number | null;
}
export interface ControlReport { from: string; to: string; staff: ControlRow[] }
