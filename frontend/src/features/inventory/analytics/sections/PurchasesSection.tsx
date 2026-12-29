import { formatMoney } from 'lib/format/money';
import type { Purchases } from 'types/restaurant/inventory-analytics';
import BarList from '../parts/BarList';
import DayBars from '../parts/DayBars';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

/** What was bought, from whom, and how the prices moved. */
export default function PurchasesSection({ p, sym }: { p: Purchases; sym: string }) {
  const m = (n: number): string => formatMoney(n, sym);
  if (p.by_ingredient.length === 0) return <Panel title="Purchases"><Empty text="No deliveries were recorded in this period." /></Panel>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Spent most on" sub="by value" right={<span className="font-mono text-sm text-white">{m(p.total_value)}</span>}>
          <BarList rows={p.by_ingredient.slice(0, 10).map(i => ({ key: String(i.id), label: i.name, value: i.value, text: m(i.value), note: `${i.quantity} ${i.unit} · ${i.deliveries} deliver${i.deliveries > 1 ? 'ies' : 'y'}` }))} />
          {p.unpriced > 0 && <p className="text-[10px] text-zinc-600 mt-3">{p.unpriced} deliver{p.unpriced > 1 ? 'ies were' : 'y was'} saved without a price and count as {m(0)}.</p>}
        </Panel>
        <Panel title="Spending by day"><DayBars days={p.daily.map(d => ({ date: d.date, value: d.value }))} label="Spending by day" format={m} /></Panel>
        <Panel title="Suppliers"><BarList color="bg-sky-500" rows={p.by_supplier.map(s => ({ key: s.supplier, label: s.supplier, value: s.value, text: m(s.value), note: `${s.deliveries} deliver${s.deliveries > 1 ? 'ies' : 'y'}` }))} /></Panel>
        <Panel title="Price changes" sub="latest delivery against the one before">
          {p.price_changes.length === 0 ? <Empty text="No price changes in this period." /> : (
            <Table rows={p.price_changes} rowKey={r => String(r.id)} cols={[
              { head: 'Ingredient', cell: r => r.name }, { head: 'Was', cell: r => `${m(r.from)}/${r.unit}`, right: true }, { head: 'Now', cell: r => `${m(r.to)}/${r.unit}`, right: true },
              { head: 'Change', cell: r => <span className={r.pct > 0 ? 'text-red-400' : 'text-emerald-400'}>{r.pct > 0 ? '+' : ''}{r.pct}%</span>, right: true },
            ]} />)}
        </Panel>
      </div>
    </div>
  );
}
