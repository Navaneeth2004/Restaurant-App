import BillPreview from 'features/billing/components/BillPreview';
import Badge from 'components/ui/feedback/Badge';
import { formatMoney } from 'lib/format/money';
import type { AvailableBillStyle } from 'types/core/bill-style';

interface Props { style: AvailableBillStyle; sym: string; busy: boolean; onUse: (slug: string) => void; onRequest: (style: AvailableBillStyle) => void; onPreview: (style: AvailableBillStyle) => void }

/** One bill style: a small sample bill, its name and price, a full preview, and the one thing the admin can do with it. */
export default function StyleCard({ style, sym, busy, onUse, onRequest, onPreview }: Props) {
  const free = style.state === 'free';
  return (
    <section className={`rounded-xl border p-2.5 flex flex-col gap-2 ${style.selected ? 'border-brand-500/60 bg-brand-500/5' : 'border-surface-border bg-surface-card'}`}>
      <div className="max-h-36 overflow-hidden rounded-lg"><BillPreview spec={style.spec} id={style.slug} /></div>
      <button type="button" className="btn btn-sm" onClick={() => onPreview(style)}>Preview &amp; print demo</button>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-white text-xs font-semibold truncate">{style.name}</p>
          {style.description && <p className="text-zinc-500 text-[11px] mt-0.5 line-clamp-2">{style.description}</p>}
        </div>
        <Badge tone={free ? 'green' : 'amber'}>{free ? (style.price > 0 ? 'Unlocked' : 'Free') : formatMoney(style.price, sym).replace(/\.00$/, '')}</Badge>
      </div>
      {style.selected ? <p className="text-center text-xs font-bold text-brand-400 py-1.5 rounded-lg bg-brand-500/10 border border-brand-500/25">In use</p>
        : free ? <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={() => onUse(style.slug)}>Use this style</button>
        : <button type="button" className="btn btn-sm" disabled={busy} onClick={() => onRequest(style)}>Request unlock</button>}
    </section>
  );
}
