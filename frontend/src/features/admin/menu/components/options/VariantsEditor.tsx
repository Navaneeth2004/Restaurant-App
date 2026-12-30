import Section from 'features/admin/menu/components/form/Section';
import { blankVariant, VariantRow } from 'features/admin/menu/hooks/menu-form';

interface Props { rows: ReadonlyArray<VariantRow>; sym: string; onChange: (rows: VariantRow[]) => void }

/** Portions of one item (Quarter, Half, Full): each has its own price and the share of stock it uses (half = 0.5). */
export default function VariantsEditor({ rows, sym, onChange }: Props) {
  const edit = (i: number, patch: Partial<VariantRow>): void => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  return (
    <Section title="Sizes / portions (optional)" hint="Quarter, Half, Full… the waiter picks one. Each size has its own price, so the item's own price is not needed."
      action={<button type="button" className="btn btn-sm text-xs shrink-0" onClick={() => onChange([...rows, blankVariant()])}>+ Add size</button>}>
      {rows.length === 0 && <p className="text-zinc-500 text-xs leading-relaxed">No sizes: the item is sold at the single price above.</p>}
      {rows.map((r, i) => (
        <div key={r.id ?? `new-${i}`} className="grid grid-cols-[1fr_5.5rem_4.5rem_auto] gap-2 items-end">
          <div className="min-w-0"><label className="label" htmlFor={`vr-n-${i}`}>Name</label><input id={`vr-n-${i}`} className="input" maxLength={40} placeholder="Half" value={r.name} onChange={e => edit(i, { name: e.target.value })} /></div>
          <div className="min-w-0"><label className="label" htmlFor={`vr-p-${i}`}>Price {sym}</label><input id={`vr-p-${i}`} className="input" type="number" min="0" step="0.01" value={r.price} onChange={e => edit(i, { price: e.target.value })} /></div>
          <div className="min-w-0"><label className="label" htmlFor={`vr-f-${i}`}>Stock</label><input id={`vr-f-${i}`} className="input" type="number" min="0.01" step="0.01" title="Share of one portion's stock this uses" value={r.factor} onChange={e => edit(i, { factor: e.target.value })} /></div>
          <button type="button" className="btn btn-sm text-xs" aria-label={`Remove ${r.name || 'portion'}`} onClick={() => onChange(rows.filter((_, idx) => idx !== i))}>✕</button>
        </div>
      ))}
      {rows.length > 0 && <p className="text-zinc-500 text-xs leading-relaxed">Stock = how much of one portion&apos;s count and recipe it uses: Half 0.5, Full 1.</p>}
    </Section>
  );
}
