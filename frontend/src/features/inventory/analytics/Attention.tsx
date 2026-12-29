import Icon from 'components/ui/base/Icon';
import type { Attention as Item } from 'types/restaurant/inventory-analytics';
import Panel, { Empty } from './parts/Panel';

const TONE: Record<Item['level'], string> = { bad: 'text-red-400 bg-red-500/10 border-red-500/20', warn: 'text-amber-400 bg-amber-500/10 border-amber-500/20', info: 'text-blue-400 bg-blue-500/10 border-blue-500/20' };

/** What to look at first. */
export default function Attention({ items }: { items: ReadonlyArray<Item> }) {
  return (
    <Panel title="Needs attention" sub={items.length ? `${items.length} thing${items.length > 1 ? 's' : ''} to look at` : undefined}>
      {items.length === 0 ? <Empty text="Nothing needs attention right now." /> : (
        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {items.map((a, i) => (
            <li key={`${a.kind}-${a.ingredient_id ?? i}-${i}`} className={`flex items-start gap-2 px-3 py-2 rounded-lg border text-xs ${TONE[a.level]}`}>
              <Icon name={a.level === 'info' ? 'info' : 'alert'} className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />{a.text}
            </li>
          ))}
        </ul>)}
    </Panel>
  );
}
