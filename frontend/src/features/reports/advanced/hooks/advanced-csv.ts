import { count, money, toCsv } from 'features/export/hooks/revenue/csv';
import type { AdvancedReport } from 'types/office/reports';

/** One row per day of the period, oldest first. */
export function advancedDailyCsv(r: AdvancedReport, sym: string): string {
  const rows = [...r.daily].sort((a, b) => a.day.localeCompare(b.day)).map(d => [d.day, count(d.orders), money(d.revenue)]);
  return toCsv(['Date', 'Visits', `Revenue before tax (${sym})`], rows);
}

/** Every item sold in the period, best seller first. */
export function advancedItemsCsv(r: AdvancedReport, sym: string): string {
  return toCsv(['Item', 'Sold', `Revenue before tax (${sym})`, 'Share of sales (%)'], r.items.map(i => [i.name, count(i.qty), money(i.revenue), money(i.share)]));
}
