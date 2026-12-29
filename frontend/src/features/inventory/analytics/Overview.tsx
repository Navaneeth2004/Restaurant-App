import { formatMoney } from 'lib/format/money';
import type { Analytics } from 'types/restaurant/inventory-analytics';
import Attention from './Attention';
import BarList from './parts/BarList';
import Panel, { Empty } from './parts/Panel';
import Tiles from './Tiles';

/** Everything at a glance: the key numbers, what needs attention, and the top few of sold, wasted and reorder. */
export default function Overview({ a, onTab }: { a: Analytics; onTab: (key: string) => void }) {
  const sym = a.currency;
  const m = (n: number): string => formatMoney(n, sym);
  const reorder = a.usage.filter(u => u.reorder).slice(0, 6);
  const link = (key: string, text: string) => <button type="button" className="text-[11px] text-brand-400 hover:underline" onClick={() => onTab(key)}>{text}</button>;
  return (
    <div className="space-y-4">
      <Tiles s={a.summary} sym={sym} />
      <Attention items={a.attention} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Best sellers" right={link('sold', 'All sales')}>
          {a.sold.items.length === 0 ? <Empty text="No bills in this period." /> : <BarList rows={a.sold.items.slice(0, 5).map(i => ({ key: i.name, label: i.name, value: i.revenue, text: m(i.revenue), note: `${i.qty_sold} sold` }))} />}
        </Panel>
        <Panel title="Wasted most" right={link('wastage', 'All wastage')}>
          {a.wastage.by_ingredient.length === 0 ? <Empty text="No wastage recorded." /> : <BarList color="bg-amber-500" rows={a.wastage.by_ingredient.slice(0, 5).map(i => ({ key: String(i.id), label: i.name, value: i.value, text: m(i.value), note: `${i.quantity} ${i.unit}` }))} />}
        </Panel>
        <Panel title="Reorder soon" right={link('usage', 'All usage')}>
          {reorder.length === 0 ? <Empty text="Nothing to reorder." /> : (
            <ul className="space-y-2">{reorder.map(u => <li key={u.id} className="flex justify-between text-xs gap-3"><span className="text-zinc-300 truncate">{u.name}</span><span className="font-mono text-zinc-400 flex-shrink-0">{u.stock} {u.unit}{u.days_left !== null ? ` · ${u.days_left}d` : ''}</span></li>)}</ul>)}
        </Panel>
      </div>
      {!a.recipes.available && (
        <Panel title="Expected against actual use and food cost" sub="Needs recipes">
          <p className="text-zinc-600 text-xs">These need a recipe for each dish, so the app can tell what a sale should have used. They are not switched on yet.</p>
        </Panel>)}
    </div>
  );
}
