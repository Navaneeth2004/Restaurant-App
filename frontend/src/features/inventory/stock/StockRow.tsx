import Icon from 'components/ui/base/Icon';
import type { Ingredient } from 'types/restaurant/inventory';
import { qty } from '../format';

interface Props { item: Ingredient; canManage: boolean; onHistory: (i: Ingredient) => void; onWaste: (i: Ingredient) => void; onEdit: (i: Ingredient) => void; onDelete: (i: Ingredient) => void }

export default function StockRow({ item, canManage, onHistory, onWaste, onEdit, onDelete }: Props) {
  const btn = 'w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-white hover:bg-surface-raised transition-colors';
  const badge = item.empty ? ['Out', 'text-red-400 bg-red-500/10'] : item.low ? ['Low', 'text-amber-400 bg-amber-500/10'] : null;
  return (
    <li className="flex items-center gap-3 px-3 sm:px-4 py-3 border-b border-surface-border last:border-b-0">
      <button type="button" className="flex-1 min-w-0 text-left" onClick={() => onHistory(item)} aria-label={`${item.name} history`}>
        <span className="block text-sm font-semibold text-white truncate">{item.name}</span>
        <span className="block text-[11px] text-zinc-600">Low at {qty(item.low_level, item.unit)}</span>
      </button>
      {badge && <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${badge[1]}`}>{badge[0]}</span>}
      <span className="font-mono text-sm text-zinc-200 w-24 text-right flex-shrink-0">{qty(item.stock, item.unit)}</span>
      <div className="flex items-center flex-shrink-0">
        <button type="button" className={btn} aria-label={`Record wastage of ${item.name}`} title="Wastage" onClick={() => onWaste(item)}><Icon name="warning" className="w-3.5 h-3.5" /></button>
        {canManage && <button type="button" className={btn} aria-label={`Edit ${item.name}`} title="Edit" onClick={() => onEdit(item)}><Icon name="edit" className="w-3.5 h-3.5" /></button>}
        {canManage && <button type="button" className={`${btn} hover:text-red-400`} aria-label={`Remove ${item.name}`} title="Remove" onClick={() => onDelete(item)}><Icon name="x" className="w-3.5 h-3.5" /></button>}
      </div>
    </li>
  );
}
