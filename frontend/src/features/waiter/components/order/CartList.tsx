import { formatMoney } from 'lib/format/money';
import type { CartLine } from 'lib/orders/cart';
import { showQuantity } from 'lib/orders/items/item-options';
import type { Kitchen } from 'types/restaurant/kitchens';

interface Props {
  cart: ReadonlyArray<CartLine>; sym: string; heading: string;
  /** With two or more kitchens each line can be sent to a kitchen other than its menu default. */
  kitchens: ReadonlyArray<Kitchen>;
  onQty: (index: number, delta: number) => void; onNote: (index: number, note: string) => void;
  onKitchen: (index: number, kitchenId: number | null) => void;
  /** Given for a table (not a parcel): a line can be held so the kitchen waits to be told to start it. */
  onHold?: (index: number, hold: boolean) => void;
}

const FIELD = 'mt-1.5 w-full bg-surface-raised border border-surface-border rounded-lg px-2 py-1 text-[11px] text-zinc-300 outline-none focus:border-brand-500/50';

export default function CartList({ cart, sym, heading, kitchens, onQty, onNote, onKitchen, onHold }: Props) {
  if (cart.length === 0) return null;
  const step = 'w-6 h-6 rounded-lg bg-surface-raised border border-surface-border text-zinc-400 hover:text-white flex items-center justify-center text-sm';
  return (
    <div className="divide-y divide-surface-border">
      <div className="px-3 pt-2.5 pb-1 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
        <span className="text-[9px] font-bold uppercase tracking-widest text-brand-400">{heading}</span>
      </div>
      {cart.map((item, idx) => (
        <div key={`${item.menu_item_id}-${idx}`} className="px-3 py-2.5">
          <div className="flex items-start gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-semibold">{item.name}</p>
              {!!item.addon_names?.length && <p className="text-zinc-400 text-[11px]">+ {item.addon_names.join(', ')}</p>}
              <p className="font-mono text-brand-400 text-xs mt-0.5">{formatMoney(item.price * item.quantity, sym)}</p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button type="button" aria-label={`Fewer ${item.name}`} className={step} onClick={() => onQty(idx, -1)}>−</button>
              <span className="font-mono text-white text-xs min-w-4 text-center">{showQuantity(item.quantity, item.unit)}</span>
              <button type="button" aria-label={`More ${item.name}`} className={step} onClick={() => onQty(idx, 1)}>+</button>
            </div>
          </div>
          <input aria-label={`Note for ${item.name}`} placeholder="Note, e.g. no onions" value={item.note} onChange={e => onNote(idx, e.target.value)}
            className={`${FIELD} placeholder-zinc-600`} />
          {onHold && (
            <button type="button" aria-pressed={!!item.hold} onClick={() => onHold(idx, !item.hold)}
              className={`mt-1.5 text-[11px] font-semibold px-2 py-1 rounded-lg border ${item.hold ? 'border-amber-500/50 text-amber-300 bg-amber-500/10' : 'border-surface-border text-zinc-500 hover:text-zinc-300'}`}>
              {item.hold ? `Held: ${item.name} waits until you fire it` : 'Hold for later (fire when ready)'}
            </button>
          )}
          {kitchens.length > 1 && (
            <select aria-label={`Kitchen for ${item.name}`} className={FIELD} value={item.kitchen_id ?? ''}
              onChange={e => onKitchen(idx, e.target.value === '' ? null : Number(e.target.value))}>
              <option value="">Kitchen: menu default</option>
              {kitchens.map(k => <option key={k.id} value={k.id}>Send to {k.name}</option>)}
            </select>
          )}
        </div>
      ))}
    </div>
  );
}
