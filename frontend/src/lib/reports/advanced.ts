import type { HeatCell, ShareRow } from 'types/office/reports';

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

/** Change from the earlier period in percent; null when there is nothing to compare with. */
export const changePct = (current: number, earlier: number): number | null => (earlier > 0 ? ((current - earlier) / earlier) * 100 : null);

/** 0 -> "12a", 13 -> "1p". */
export const hourLabel = (h: number): string => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'a' : 'p'}`;

export interface Heatmap {
  hours: number[];
  rows: { weekday: number; values: number[] }[];
  max: number;
  peak: HeatCell;
}

/** Monday-first grid covering only the hours that had visits (first to last), or null when there were none. */
export function buildHeatmap(cells: ReadonlyArray<HeatCell>): Heatmap | null {
  if (cells.length === 0) return null;
  const first = Math.min(...cells.map(c => c.hour));
  const last = Math.max(...cells.map(c => c.hour));
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const grid = Array.from({ length: 7 }, () => new Array<number>(hours.length).fill(0));
  let peak = cells[0];
  for (const c of cells) {
    grid[c.weekday][c.hour - first] += c.visits;
    if (c.visits > peak.visits) peak = c;
  }
  return { hours, rows: MONDAY_FIRST.map(weekday => ({ weekday, values: grid[weekday] })), max: peak.visits, peak };
}

/** Best sellers, and the slowest few of the rest (slowest first). */
export function splitItems(items: ReadonlyArray<ShareRow>, top = 8, slow = 5): { top: ShareRow[]; slow: ShareRow[] } {
  return { top: items.slice(0, top), slow: items.slice(top).slice(-slow).reverse() };
}
