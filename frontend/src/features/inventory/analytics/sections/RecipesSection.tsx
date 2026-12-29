import { formatMoney } from 'lib/format/money';
import type { RecipeStats } from 'types/restaurant/inventory-analytics';
import BarList from '../parts/BarList';
import DayBars from '../parts/DayBars';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

/** What the recipes tell: food cost against sales, what each dish costs, and where a stock count found something the sales do not explain. */
export default function RecipesSection({ r, sym }: { r: RecipeStats; sym: string }) {
  const m = (n: number): string => formatMoney(n, sym);
  const s = r.summary;
  const tiles = [
    { label: 'Food cost', value: s.food_cost_pct === null ? '—' : `${s.food_cost_pct}%`, sub: 'of what those dishes sold for', tone: s.food_cost_pct !== null && s.food_cost_pct > 40 ? 'text-amber-400' : undefined },
    { label: 'Cost of dishes sold', value: m(s.cost), sub: `${s.costed_dishes} dishes with a recipe` },
    { label: 'Stock count gap', value: m(s.gap_value), sub: s.gap_value < 0 ? 'less on the shelf than expected' : 'against what the sales explain', tone: s.gap_value < 0 ? 'text-red-400' : undefined },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {tiles.map(t => (
          <div key={t.label} className="rounded-xl border border-surface-border bg-surface-card p-3.5 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">{t.label}</p>
            <p className={`font-mono font-bold text-xl leading-tight break-words ${t.tone ?? 'text-white'}`}>{t.value}</p>
            <p className="text-zinc-600 text-[11px] mt-1.5">{t.sub}</p>
          </div>
        ))}
      </div>
      <Panel title="Cost by dish" sub="what the ingredients of the dishes sold cost, against what they sold for">
        {r.by_dish.length === 0 ? <Empty text="No dish with a recipe was sold in this period." /> : (
          <Table rows={r.by_dish} rowKey={d => String(d.id)} cols={[
            { head: 'Dish', cell: d => d.name }, { head: 'Sold', cell: d => String(d.sold), right: true }, { head: 'Sales', cell: d => m(d.revenue), right: true },
            { head: 'Cost', cell: d => m(d.cost), right: true },
            { head: 'Food cost', cell: d => <span className={d.cost_pct !== null && d.cost_pct > 40 ? 'text-amber-400' : ''}>{d.cost_pct === null ? '—' : `${d.cost_pct}%`}</span>, right: true },
          ]} />)}
      </Panel>
      <Panel title="Expected use against the stock count" sub="the sales say how much should have gone; a count that finds less means waste or loss">
        {r.by_ingredient.length === 0 ? <Empty text="Nothing was used by recipes in this period." /> : (
          <Table rows={r.by_ingredient} rowKey={i => String(i.id)} cols={[
            { head: 'Ingredient', cell: i => i.name }, { head: 'Expected use', cell: i => `${i.expected_used} ${i.unit}`, right: true }, { head: 'Value', cell: i => m(i.used_value), right: true },
            { head: 'Count found', cell: i => <span className={i.counted_gap < 0 ? 'text-red-400' : i.counted_gap > 0 ? 'text-emerald-400' : ''}>{i.counted_gap === 0 ? '—' : `${i.counted_gap > 0 ? '+' : ''}${i.counted_gap} ${i.unit}`}</span>, right: true },
          ]} />)}
      </Panel>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Cost by day">
          {r.daily.length === 0 ? <Empty text="No cost in this period." /> : <DayBars color="bg-amber-500" days={r.daily.map(d => ({ date: d.date, value: d.cost }))} label="Dish cost by day" format={m} />}
        </Panel>
        <Panel title="Best sellers without a recipe" sub={r.coverage.sales_covered_pct === null ? undefined : `recipes cover ${r.coverage.sales_covered_pct}% of sales`}>
          {r.missing.length === 0 ? <Empty text="Every best seller has a recipe." /> : <BarList color="bg-sky-500" rows={r.missing.map(d => ({ key: String(d.id), label: d.name, value: d.revenue, text: m(d.revenue), note: `sold ${d.sold}` }))} />}
        </Panel>
      </div>
    </div>
  );
}
