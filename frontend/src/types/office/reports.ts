export interface TopItem { name: string; total_qty: number; total_rev: number }
export interface ReportSummary {
  revenue: number; ordersCount: number; activeOrders: number; occupiedTables: number; topItems: TopItem[];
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
