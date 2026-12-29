import type { Coverage as Data } from 'types/restaurant/recipes';

/** How far the recipes reach: the best sellers with one, and the share of sales they cover. */
export default function Coverage({ c }: { c: Data }) {
  const top = c.top_count > 0 ? `${c.top_with_recipe} of your top ${c.top_count} sellers have a recipe` : 'No sales in the last 30 days yet';
  const share = c.sales_covered_pct === null ? '' : ` · recipes cover ${c.sales_covered_pct}% of your sales`;
  return (
    <p className="text-xs text-zinc-400 rounded-lg bg-surface-raised border border-surface-border px-3 py-2">
      {top}{share} · {c.with_recipe} of {c.dishes} dishes. Start with the best sellers at the top.
    </p>
  );
}
