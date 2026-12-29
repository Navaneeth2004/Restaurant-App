import { request, requestBlob } from '../http';
import { tzOffsetMin } from 'lib/format/local-time';
import type { Analytics, Ledger, LedgerFilter, Series } from 'types/restaurant/inventory-analytics';

export interface Period { from: string; to: string }
const q = (p: Period) => ({ from: p.from, to: p.to, tz_offset_min: tzOffsetMin() });

export const inventoryAnalytics = (p: Period, signal?: AbortSignal) => request<Analytics>('/inventory/analytics', { query: q(p), signal });
export const inventoryLedger = (p: Period, f: LedgerFilter, signal?: AbortSignal) =>
  request<Ledger>('/inventory/ledger', { query: { ...q(p), ingredient_id: f.ingredient_id, reason: f.reason, by: f.by, page: f.page }, signal });
export const ingredientSeries = (id: number, p: Period, signal?: AbortSignal) => request<Series>(`/inventory/ingredients/${id}/series`, { query: q(p), signal });
export type ExportType = 'stock' | 'ledger' | 'wastage';
export const inventoryFile = (type: ExportType, p: Period, format: 'csv' | 'json') => requestBlob('/export/inventory', { query: { ...q(p), type, format } });
