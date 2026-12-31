import Modal from 'components/ui/base/Modal';
import { formatMoney } from 'lib/format/money';
import { isWeighed } from 'lib/orders/items/item-options';
import type { MenuItem } from 'types/restaurant/catalog';
import type { NewOrderItem } from 'types/restaurant/orders';
import ChoiceGroup from './ChoiceGroup';
import { useItemPicker } from './useItemPicker';

interface Props { item: MenuItem; sym: string; onAdd: (line: NewOrderItem) => void; onClose: () => void; z?: number }

const FIELD = 'w-full bg-surface-raised border border-surface-border rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-brand-500/60';

/** Asks for what an item needs before it can be added: a portion, add-ons, a weight, or a price. */
export default function ItemPickerModal({ item, sym, onAdd, onClose, z }: Props) {
  const p = useItemPicker(item);
  const weighed = isWeighed(item);
  const unit = item.unit || 'kg';
  return (
    <Modal title={item.name} onClose={onClose} className="max-w-md" showClose sheet z={z}>
      <div className="space-y-5">
        <header className="pr-10">
          <h3 className="font-bold text-white text-lg leading-tight break-words">{item.name}</h3>
          <p className="text-zinc-500 text-xs mt-0.5">{weighed ? `${formatMoney(item.price, sym)} per ${unit}` : p.open ? 'Type the price' : 'Choose how it is served'}</p>
        </header>
        {p.variants.length > 0 && (
          <ChoiceGroup title="Portion" choices={p.variants} picked={p.variantId === null ? [] : [p.variantId]} sym={sym} radio portion onToggle={p.setVariantId} />
        )}
        {p.groups.map(g => (
          <ChoiceGroup key={g.id} title={g.name} hint={`${g.required ? 'choose' : 'optional'}${g.multiple ? ', any number' : ', one'}`} choices={g.addons}
            picked={p.addonIds} sym={sym} radio={!!g.required && !g.multiple} onToggle={id => p.toggleAddon(g.id, id)} />
        ))}
        {weighed && (
          <label className="block text-xs text-zinc-400">Weight ({unit}) · {formatMoney(item.price, sym)} per {unit}
            <input className={`${FIELD} mt-1`} type="number" inputMode="decimal" min="0.001" max="999.999" step="0.001" autoFocus value={p.weight}
              onChange={e => p.setWeight(e.target.value)} placeholder="e.g. 0.75" />
          </label>
        )}
        {p.open && (
          <label className="block text-xs text-zinc-400">Price ({sym}{item.open_min ? `, from ${formatMoney(item.open_min, sym)}` : ''}, at most {formatMoney(item.open_max ?? 0, sym)})
            <input className={`${FIELD} mt-1`} type="number" inputMode="decimal" min="0.01" step="0.01" autoFocus value={p.typed}
              onChange={e => p.setTyped(e.target.value)} placeholder="Type the price" />
          </label>
        )}
        {!weighed && (
          <div className="flex items-center justify-between text-sm text-zinc-300 border-t border-surface-border pt-4">
            <span>Quantity</span>
            <span className="flex items-center gap-2">
              <button type="button" aria-label="Fewer" className="w-10 h-10 rounded-lg bg-surface-raised border border-surface-border text-white text-lg" onClick={p.less}>−</button>
              <span className="font-mono text-white w-8 text-center text-base">{p.quantity}</span>
              <button type="button" aria-label="More" className="w-10 h-10 rounded-lg bg-surface-raised border border-surface-border text-white text-lg" onClick={p.more}>+</button>
            </span>
          </div>
        )}
        {p.missing.length > 0 && <p className="text-xs text-amber-400">Choose {p.missing.join(', ')} to continue.</p>}
        <button type="button" disabled={!p.ready} className="w-full rounded-xl bg-brand-500 py-3.5 text-sm font-bold text-white disabled:opacity-40"
          onClick={() => { onAdd(p.line()); onClose(); }}>
          Add to order · {formatMoney(p.total, sym)}
        </button>
      </div>
    </Modal>
  );
}
