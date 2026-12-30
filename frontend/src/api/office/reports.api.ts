import { request } from '../http';
import { tzOffsetMin } from 'lib/format/local-time';
import type { Order } from 'types/restaurant/orders';
import type { AdvancedReport, ControlReport, ReportSummary, RevenueDay } from 'types/office/reports';

const tz = () => ({ tz_offset_min: tzOffsetMin() });

export const getReportToday = (signal?: AbortSignal) => request<ReportSummary>('/reports/today', { query: tz(), signal });
export const getRevenueChart = (signal?: AbortSignal) => request<RevenueDay[]>('/reports/revenue', { query: tz(), signal });
/** The server caps history at 200 order rows unless `limit` is sent (its maximum is 1000). `before` (an ISO time) gives the next older page. */
export const getReportHistory = (range: { from: string; to: string }, signal?: AbortSignal, limit?: number, before?: string) =>
  request<Order[]>('/reports/history', { query: { ...tz(), from: range.from, to: range.to, limit, before }, signal });
/** Advanced analytics (needs the advanced-analytics feature). */
export const getAdvancedReport = (range: { from: string; to: string }, signal?: AbortSignal) =>
  request<AdvancedReport>('/reports/advanced', { query: { ...tz(), from: range.from, to: range.to }, signal });
/** Who did what: bills closed and money taken, and what was cancelled, discounted, given free or changed, per person. */
export const getControlReport = (range: { from: string; to: string }, signal?: AbortSignal) =>
  request<ControlReport>('/reports/control', { query: { ...tz(), from: range.from, to: range.to }, signal });
