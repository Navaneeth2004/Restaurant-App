import { formatMoney } from 'lib/format/money';
import { formatDateTime } from 'lib/format/local-time';
import type { Sold } from 'types/restaurant/inventory-analytics';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

/** How the counted dishes did day by day. What sold overall is in Reports → Analytics. */
export default function SoldSection({ sold, sym }: { sold: Sold; sym: string }) {
  const m = (n: number): string => formatMoney(n, sym);
  return (
    <Panel title="Counted dishes" sub="Prepared, sold and left over, for every item that has a portion count">
      {sold.counted_items.length === 0 ? <Empty text="No counted items yet. Give an item a portion count in Admin → Menu." /> : (
        <Table rows={sold.counted_items} rowKey={r => r.name} cols={[
          { head: 'Dish', cell: r => r.name }, { head: 'Days', cell: r => r.days, right: true }, { head: 'Sold', cell: r => r.sold, right: true },
          { head: 'Avg a day', cell: r => r.avg_sold, right: true }, { head: 'Sold out', cell: r => `${r.days_sold_out} day${r.days_sold_out === 1 ? '' : 's'}`, right: true },
          { head: 'Left over', cell: r => `${r.leftover} (${m(r.leftover_value)})`, right: true },
        ]} />)}
      {sold.counted_days.length > 0 && (
        <details className="mt-4"><summary className="text-xs text-zinc-400 cursor-pointer">Day by day</summary>
          <div className="mt-2 max-h-72 overflow-y-auto">
            <Table rows={[...sold.counted_days].reverse()} rowKey={r => `${r.day}-${r.name}`} cols={[
              { head: 'Day', cell: r => r.day }, { head: 'Dish', cell: r => r.name }, { head: 'Started', cell: r => r.start, right: true }, { head: 'Sold', cell: r => r.sold, right: true },
              { head: 'Left', cell: r => r.left, right: true }, { head: 'Ran out', cell: r => (r.sold_out_at ? formatDateTime(r.sold_out_at) : '—'), right: true },
            ]} />
          </div></details>)}
    </Panel>
  );
}
