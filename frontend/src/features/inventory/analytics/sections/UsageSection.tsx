import { formatMoney } from 'lib/format/money';
import type { StocktakeLine, UsageLine } from 'types/restaurant/inventory-analytics';
import { formatDateTime } from 'lib/format/local-time';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

interface Props { usage: ReadonlyArray<UsageLine>; counts: ReadonlyArray<StocktakeLine>; sym: string; onOpen: (id: number) => void }

/** What is being used, how long the stock will last, what to reorder, and what each stocktake found. */
export default function UsageSection({ usage, counts, sym, onOpen }: Props) {
  const m = (n: number): string => formatMoney(n, sym);
  const reorder = usage.filter(u => u.reorder);
  return (
    <div className="space-y-4">
      <Panel title="Reorder" sub="out, low, or about three days of stock or less">
        {reorder.length === 0 ? <Empty text="Nothing to reorder right now." /> : (
          <Table rows={reorder} rowKey={r => String(r.id)} onRow={r => onOpen(r.id)} cols={[
            { head: 'Ingredient', cell: r => r.name }, { head: 'In stock', cell: r => `${r.stock} ${r.unit}`, right: true },
            { head: 'Use a day', cell: r => (r.per_day === null ? '—' : `${r.per_day} ${r.unit}`), right: true },
            { head: 'Lasts', cell: r => (r.days_left === null ? '—' : `${r.days_left} days`), right: true },
          ]} />)}
      </Panel>
      <Panel title="Usage" sub="from your stocktakes: what was missing at each count is what was used or lost since the last one">
        <Table rows={usage} rowKey={r => String(r.id)} onRow={r => onOpen(r.id)} cols={[
          { head: 'Ingredient', cell: r => r.name }, { head: 'Used', cell: r => `${r.used} ${r.unit}`, right: true }, { head: 'Value', cell: r => m(r.used_value), right: true },
          { head: 'A day', cell: r => (r.per_day === null ? 'Count twice' : `${r.per_day} ${r.unit}`), right: true },
          { head: 'Last counted', cell: r => (r.last_counted ? formatDateTime(r.last_counted) : 'Never'), right: true },
        ]} />
      </Panel>
      <Panel title="Stocktakes" sub="what the app expected against what was counted">
        {counts.length === 0 ? <Empty text="No stocktake in this period." /> : (
          <Table rows={counts} rowKey={r => String(r.id)} cols={[
            { head: 'When', cell: r => formatDateTime(r.at) }, { head: 'Ingredient', cell: r => r.name }, { head: 'Expected', cell: r => `${r.expected} ${r.unit}`, right: true },
            { head: 'Counted', cell: r => `${r.counted} ${r.unit}`, right: true },
            { head: 'Difference', cell: r => <span className={r.diff < 0 ? 'text-red-400' : r.diff > 0 ? 'text-emerald-400' : ''}>{r.diff > 0 ? '+' : ''}{r.diff} {r.unit}</span>, right: true },
            { head: 'By', cell: r => r.by || '—' },
          ]} />)}
      </Panel>
    </div>
  );
}
