import { formatMoney } from 'lib/format/money';
import type { Analytics } from 'types/restaurant/inventory-analytics';
import Attention from './Attention';
import BarList from './parts/BarList';
import Panel, { Empty } from './parts/Panel';
import Tiles from './Tiles';

/** Everything at a glance: the key numbers, what needs attention, and the top few of sold, wasted and reorder. */
export default function Overview({ a, onTab, recipesOn = false }: { a: Analytics; onTab: (key: string) => void; recipesOn?: boolean }) {
  const sym = a.currency;
  const m = (n: number): string => formatMoney(n, sym);
  const left = a.sold.counted_items.filter(i => i.leftover_value > 0).sort((x, y) => y.leftover_value - x.leftover_value).slice(0, 5);
  const reorder = a.usage.filter(u => u.reorder).slice(0, 6);
  const link = (key: string, text: string) => <button type="button" className="text-[11px] text-brand-400 hover:underline" onClick={() => onTab(key)}>{text}</button>;
  return (
    <div className="space-y-4">
      <Tiles s={a.summary} sym={sym} fromSales={a.recipes.available} leftover={a.sold.counted_items.reduce((t, i) => t + i.leftover_value, 0)} />
      <Attention items={a.attention} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Left over most" right={link('sold', 'All dishes')}>
          {left.length === 0 ? <Empty text="No counted dishes with leftovers." /> : <BarList color="bg-sky-500" rows={left.map(i => ({ key: i.name, label: i.name, value: i.leftover_value, text: m(i.leftover_value), note: `${i.leftover} left · sold ${i.sold}` }))} />}
        </Panel>
        <Panel title="Wasted most" right={link('wastage', 'All wastage')}>
          {a.wastage.by_ingredient.length === 0 ? <Empty text="No wastage recorded." /> : <BarList color="bg-amber-500" rows={a.wastage.by_ingredient.slice(0, 5).map(i => ({ key: String(i.id), label: i.name, value: i.value, text: m(i.value), note: `${i.quantity} ${i.unit}` }))} />}
        </Panel>
        <Panel title="Reorder soon" right={link('usage', 'All usage')}>
          {reorder.length === 0 ? <Empty text="Nothing to reorder." /> : (
            <ul className="space-y-2">{reorder.map(u => <li key={u.id} className="flex justify-between text-xs gap-3"><span className="text-zinc-300 truncate">{u.name}</span><span className="font-mono text-zinc-400 flex-shrink-0">{u.stock} {u.unit}{u.days_left !== null ? ` · ${u.days_left}d` : ''}</span></li>)}</ul>)}
        </Panel>
      </div>
      {a.recipes.available && (
        <Panel title="Food cost" sub="from your recipes" right={link('recipes', 'Details')}>
          <p className="text-zinc-300 text-sm">{a.recipes.summary.food_cost_pct === null ? 'No dish with a recipe was sold in this period.' : `${a.recipes.summary.food_cost_pct}% of what the dishes sold for went on ingredients (${m(a.recipes.summary.cost)}).`}</p>
        </Panel>)}
      {!a.recipes.available && recipesOn && (
        <Panel title="Food cost and expected use" sub="Optional">
          <p className="text-zinc-600 text-xs">Recipes are not switched on. They let the app work out what each dish costs and what the sales should have used. Switch them on in the Recipes tab.</p>
        </Panel>)}
    </div>
  );
}
