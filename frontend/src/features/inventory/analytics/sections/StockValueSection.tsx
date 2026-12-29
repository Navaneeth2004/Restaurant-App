import { formatMoney } from 'lib/format/money';
import type { StockLine } from 'types/restaurant/inventory-analytics';
import BarList from '../parts/BarList';
import Panel, { Empty } from '../parts/Panel';
import Table from '../parts/Table';

/** The money sitting in the store: every ingredient with its amount and value. */
export default function StockValueSection({ stock, sym, onOpen }: { stock: ReadonlyArray<StockLine>; sym: string; onOpen: (id: number) => void }) {
  const m = (n: number): string => formatMoney(n, sym);
  const byValue = [...stock].sort((a, b) => b.value - a.value);
  if (stock.length === 0) return <Panel title="Stock value"><Empty text="No ingredients yet." /></Panel>;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Panel title="Most money in stock" sub="top 10 by value"><BarList rows={byValue.slice(0, 10).map(i => ({ key: String(i.id), label: i.name, value: i.value, text: m(i.value), note: `${i.stock} ${i.unit} at ${m(i.cost)}` }))} /></Panel>
      <Panel title="All ingredients" sub="click one for its detail">
        <Table rows={byValue} rowKey={r => String(r.id)} onRow={r => onOpen(r.id)} cols={[
          { head: 'Ingredient', cell: r => r.name }, { head: 'In stock', cell: r => `${r.stock} ${r.unit}`, right: true }, { head: 'Value', cell: r => m(r.value), right: true },
          { head: 'Status', cell: r => (r.empty ? <span className="text-red-400">Out</span> : r.low ? <span className="text-amber-400">Low</span> : 'OK'), right: true },
        ]} />
      </Panel>
    </div>
  );
}
