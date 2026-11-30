/**
 * The page buttons to draw (0-based page numbers; null = a gap "…"): the first and last page and the pages
 * next to the current one, e.g. 1 … 4 5 6 … 12. A gap of a single page shows that page instead of "…".
 */
export function pageItems(current: number, pages: number): Array<number | null> {
  const keep = new Set<number>();
  for (const p of [0, pages - 1, current - 1, current, current + 1]) if (p >= 0 && p < pages) keep.add(p);
  const sorted = Array.from(keep).sort((a, b) => a - b);
  const out: Array<number | null> = [];
  sorted.forEach((p, i) => {
    if (i > 0) {
      const gap = p - sorted[i - 1];
      if (gap === 2) out.push(p - 1);
      else if (gap > 2) out.push(null);
    }
    out.push(p);
  });
  return out;
}
