import { formatMoney } from 'lib/format/money';
import type { Wastage } from 'types/restaurant/inventory-analytics';
import BarList from '../parts/BarList';
import DayBars from '../parts/DayBars';
import Panel, { Empty } from '../parts/Panel';

/** What was wasted, how much it cost, why and who recorded it. */
export default function WastageSection({ w, sym }: { w: Wastage; sym: string }) {
  const m = (n: number): string => formatMoney(n, sym);
  if (w.by_ingredient.length === 0) return <Panel title="Wastage"><Empty text="No wastage was recorded in this period." /></Panel>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Wasted most" sub="by value" right={<span className="font-mono text-sm text-amber-400">{m(w.total_value)}</span>}>
          <BarList color="bg-amber-500" rows={w.by_ingredient.slice(0, 10).map(i => ({ key: String(i.id), label: i.name, value: i.value, text: m(i.value), note: `${i.quantity} ${i.unit} · ${i.events} time${i.events > 1 ? 's' : ''}` }))} />
        </Panel>
        <Panel title="Wastage by day" sub={w.pct_of_purchases === null ? undefined : `${w.pct_of_purchases}% of what you bought`}>
          <DayBars color="bg-amber-500" days={w.daily.map(d => ({ date: d.date, value: d.value }))} label="Wastage by day" format={m} />
        </Panel>
        <Panel title="Why" sub="the reason given">
          <BarList color="bg-amber-500" rows={w.by_reason.map(r => ({ key: r.reason, label: r.reason, value: r.value, text: m(r.value), note: `${r.events} time${r.events > 1 ? 's' : ''}` }))} />
        </Panel>
        <Panel title="Recorded by" sub="who entered it">
          <BarList color="bg-sky-500" rows={w.by_person.map(r => ({ key: r.name, label: r.name, value: r.value, text: m(r.value), note: `${r.events} entr${r.events > 1 ? 'ies' : 'y'}` }))} />
        </Panel>
      </div>
    </div>
  );
}
