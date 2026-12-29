import type { BillStyle } from 'types/core/bill-style';

interface Props { styles: ReadonlyArray<BillStyle>; onEdit: (s: BillStyle) => void; onCopy: (s: BillStyle) => void; onDelete: (s: BillStyle) => void }
const BTN = 'btn btn-sm justify-center px-2';

/** The restaurant's styles, one row each, with what can be done to them. */
export default function DesignList({ styles, onEdit, onCopy, onDelete }: Props) {
  return (
    <ul className="rounded-xl border border-surface-border bg-surface-card divide-y divide-surface-border overflow-hidden">
      {styles.map(s => (
        <li key={s.slug} className="px-4 py-3.5 space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-white text-sm font-semibold">{s.name}</span>
              {s.builtin && <span className="text-[10px] font-bold text-zinc-400 border border-surface-border rounded px-1.5">Ready-made</span>}
              {s.selected && <span className="text-[10px] font-bold text-brand-400">In use</span>}
            </div>
            {s.description && <p className="text-zinc-500 text-xs mt-1">{s.description}</p>}
          </div>
          <div className="flex gap-2 sm:flex sm:flex-shrink-0">
            {!s.builtin && <button type="button" className={BTN} onClick={() => onEdit(s)}>Edit</button>}
            <button type="button" className={BTN} onClick={() => onCopy(s)}>Copy</button>
            {!s.builtin && <button type="button" className={`${BTN} btn-danger`} onClick={() => onDelete(s)}>Delete</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}
