import { formatMoney } from 'lib/format/money';
import { formatDateTime } from 'lib/format/local-time';
import type { Sold } from 'types/restaurant/inventory-analytics';
import BarList from '../parts/BarList';
import DayBars from '../parts/DayBars';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

/** What sold (from the closed bills) and how the counted dishes did day by day. */
export default function SoldSection({ sold, sym }: { sold: Sold; sym: string }) {
  const m = (n: number): string => formatMoney(n, sym);
  const top = sold.items.slice(0, 10);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Best sellers" sub="by sales, before tax" right={<span className="font-mono text-sm text-brand-400">{m(sold.summary.sales)}</span>}>
          {top.length === 0 ? <Empty text="No bills were closed in this period." /> : <BarList rows={top.map(i => ({ key: i.name, label: i.name, value: i.revenue, text: m(i.revenue), note: `${i.qty_sold} sold · ${i.share}% of sales` }))} />}
        </Panel>
        <Panel title="Sales by day" sub={`${sold.summary.bills} bills · average ${m(sold.summary.avg_bill)}`}>
          {sold.daily.length === 0 ? <Empty text="No sales yet." /> : <DayBars days={sold.daily.map(d => ({ date: d.date, value: d.sales }))} label="Sales by day" format={m} />}
        </Panel>
      </div>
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
    </div>
  );
}
