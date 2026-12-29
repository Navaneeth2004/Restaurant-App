import BillPreview from 'features/billing/components/BillPreview';
import type { BillStyle } from 'types/core/bill-style';

interface Props { style: BillStyle; busy: boolean; onUse: (slug: string) => void; onPreview: (style: BillStyle) => void }

/** One bill style: a small sample bill, its name, a full preview, and the one thing the admin can do with it. */
export default function StyleCard({ style, busy, onUse, onPreview }: Props) {
  return (
    <section className={`rounded-xl border p-2.5 flex flex-col gap-2 ${style.selected ? 'border-brand-500/60 bg-brand-500/5' : 'border-surface-border bg-surface-card'}`}>
      <div className="max-h-36 overflow-hidden rounded-lg"><BillPreview spec={style.spec} id={style.slug} /></div>
      <button type="button" className="btn btn-sm" onClick={() => onPreview(style)}>Preview &amp; print demo</button>
      <div className="min-w-0">
        <p className="text-white text-xs font-semibold truncate">{style.name}</p>
        {style.description && <p className="text-zinc-500 text-[11px] mt-0.5 line-clamp-2">{style.description}</p>}
      </div>
      {style.selected ? <p className="text-center text-xs font-bold text-brand-400 py-1.5 rounded-lg bg-brand-500/10 border border-brand-500/25">In use</p>
        : <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={() => onUse(style.slug)}>Use this style</button>}
    </section>
  );
}
