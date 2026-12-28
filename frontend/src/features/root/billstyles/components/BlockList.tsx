import Icon from 'components/ui/base/Icon';
import { useSortable } from 'hooks/sortable/useSortable';
import { BLOCK_LABELS, isRequired } from 'lib/billing/bill-blocks';
import type { BillBlock, BlockType } from 'types/core/bill-style';

const idOf = (b: BillBlock): string => b.id;
const TYPES: ReadonlyArray<BlockType> = ['logo', 'restaurant', 'meta', 'text', 'image', 'divider', 'spacer', 'items', 'totals', 'upi', 'review', 'social', 'offer', 'business', 'token'];
interface Props {
  blocks: ReadonlyArray<BillBlock>; selected: string | null; has: (type: BlockType) => boolean;
  onSelect: (id: string) => void; onReorder: (next: BillBlock[]) => void; onAdd: (type: BlockType) => void; onCopy: (id: string) => void; onRemove: (id: string) => void;
}

const summary = (b: BillBlock): string => (b.type === 'text' ? b.text.slice(0, 24) : b.print === 'both' ? '' : b.print === 'screen' ? 'screen only' : 'thermal only');

/** The blocks of the bill, top to bottom. Drag to reorder (long-press on a phone). */
export default function BlockList({ blocks, selected, has, onSelect, onReorder, onAdd, onCopy, onRemove }: Props) {
  const { getItemProps, draggingId, overId } = useSortable({ items: blocks, getId: idOf, onReorder: next => onReorder(next) });
  const tool = 'w-7 h-7 rounded-lg flex items-center justify-center text-zinc-500 hover:text-white hover:bg-surface-raised disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <div className="space-y-2">
      <ul className="space-y-1.5">
        {blocks.map(b => {
          const props = getItemProps(b.id);
          return (
            <li key={b.id} {...props} style={{ ...props.style, borderRadius: '0.75rem' }}
              className={`border bg-surface-card px-2 py-1.5 flex items-center gap-1.5 ${selected === b.id ? 'border-brand-500/60' : 'border-surface-border'} ${draggingId === b.id ? 'opacity-30' : ''} ${overId === b.id && draggingId !== b.id ? 'border-brand-500' : ''}`}>
              <span className="text-zinc-600 flex-shrink-0" aria-hidden="true"><Icon name="grip" className="w-4 h-4" /></span>
              <button type="button" aria-pressed={selected === b.id} className="flex-1 min-w-0 text-left" onClick={() => onSelect(b.id)}>
                <span className="block text-white text-xs font-semibold truncate">{BLOCK_LABELS[b.type]}</span>
                {summary(b) && <span className="block text-zinc-500 text-[10px] truncate">{summary(b)}</span>}
              </button>
              <button type="button" aria-label={`Duplicate ${BLOCK_LABELS[b.type]}`} className={tool} disabled={isRequired(b)} onClick={() => onCopy(b.id)}><Icon name="copy" className="w-3.5 h-3.5" /></button>
              <button type="button" aria-label={`Remove ${BLOCK_LABELS[b.type]}`} className={tool} disabled={isRequired(b)} onClick={() => onRemove(b.id)}><Icon name="trash" className="w-3.5 h-3.5" /></button>
            </li>
          );
        })}
      </ul>
      <select aria-label="Add a block" className="input text-xs" value="" onChange={e => { const hit = TYPES.find(t => t === e.target.value); if (hit) onAdd(hit); }}>
        <option value="">+ Add a block…</option>
        {TYPES.filter(t => !((t === 'items' || t === 'totals') && has(t))).map(t => <option key={t} value={t}>{BLOCK_LABELS[t]}</option>)}
      </select>
    </div>
  );
}