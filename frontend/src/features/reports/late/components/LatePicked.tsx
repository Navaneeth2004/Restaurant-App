import { formatMoney } from 'lib/format/money';
import { qtyLead } from 'lib/orders/items/item-text';
import type { NewOrderItem } from 'types/restaurant/orders';

interface Props { lines: ReadonlyArray<NewOrderItem>; sym: string; onRemove: (index: number) => void }

/** The items chosen with a portion, add-ons, a weight or a typed price, each with a way to take it off again. */
export default function LatePicked({ lines, sym, onRemove }: Props) {
  if (lines.length === 0) return null;
  return (
    <ul className="mt-2 rounded-lg border border-surface-border divide-y divide-surface-border/50">
      {lines.map((l, i) => (
        <li key={`${l.menu_item_id}-${i}`} className="flex items-center gap-2 px-3 py-1.5 text-xs">
          <span className="flex-1 min-w-0 text-white break-words">
            <span className="text-brand-400 font-bold">{qtyLead(l)}</span> {l.name}
            {!!l.addon_names?.length && <span className="block text-zinc-500">+ {l.addon_names.join(', ')}</span>}
          </span>
          <span className="font-mono text-zinc-400">{formatMoney(l.price * l.quantity, sym)}</span>
          <button type="button" aria-label={`Remove ${l.name}`} className="btn btn-sm" onClick={() => onRemove(i)}>✕</button>
        </li>
      ))}
    </ul>
  );
}
