import Icon from 'components/ui/base/Icon';
import type { OrderItem } from 'types/restaurant/orders';
import { addonText, qtyLead } from 'lib/orders/items/item-text';

interface Props { item: OrderItem; qtyClass: string; struck?: boolean }

export default function ItemLine({ item, qtyClass, struck = false }: Props) {
  const strike = struck ? 'line-through opacity-75' : '';
  const held = item.held === 1;
  return (
    <div className={`flex items-start gap-2.5 ${held ? 'opacity-50' : ''}`}>
      <span className={`font-mono font-bold text-lg leading-none min-min-w-8 flex-shrink-0 ${qtyClass} ${struck ? 'line-through' : ''}`}>{qtyLead(item)}</span>
      <div className="flex-1 min-w-0">
        <p className={`text-white text-sm font-semibold leading-snug ${strike}`}>{item.name}
          {held && <span className="ml-2 text-[9px] font-bold uppercase tracking-wide text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded-full align-middle">Held: do not start</span>}
        </p>
        {addonText(item) && <p className={`text-zinc-300 text-xs mt-0.5 ${strike}`}>{addonText(item)}</p>}
        {item.note && (
          <p className={`${struck ? 'text-red-400/60' : 'text-amber-400/80'} text-xs mt-0.5 flex items-center gap-1`}>
            {!struck && <Icon name="alert" className="w-3 h-3 flex-shrink-0" />}
            {item.note}
          </p>
        )}
      </div>
    </div>
  );
}
