import { formatMoney } from 'lib/format/money';
import { splitItems } from 'lib/reports/advanced';
import type { ShareRow } from 'types/office/reports';
import BarList from './BarList';

const rowsOf = (items: ReadonlyArray<ShareRow>, sym: string) => {
  const max = Math.max(...items.map(i => i.revenue), 0.01);
  return items.map(i => ({ label: i.name, value: formatMoney(i.revenue, sym), pct: (i.revenue / max) * 100, sub: `${i.qty} sold · ${i.share}% of sales` }));
};

/** Best sellers and the slowest movers of the period. */
export default function ItemsPanel({ items, sym }: { items: ReadonlyArray<ShareRow>; sym: string }) {
  const { top, slow } = splitItems(items);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <BarList title="Best Sellers" subtitle="By revenue before tax" rows={rowsOf(top, sym)} />
      <BarList title="Slow Movers" subtitle="The lowest sellers of the rest — candidates to rework or drop" rows={rowsOf(slow, sym)} color="#6366f1" />
    </div>
  );
}
