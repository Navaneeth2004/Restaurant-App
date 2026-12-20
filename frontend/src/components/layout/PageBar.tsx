import { pageItems } from 'lib/format/pages';

interface Props { page: number; pages: number; total: number; perPage: number; disabled?: boolean; onPage: (page: number) => void; label?: string }

const BTN = 'min-w-[2rem] h-8 px-2 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

/** "Showing 51–100 of 230" and the page buttons: ‹ 1 … 4 5 6 … 12 ›. Page numbers are 0-based inside, 1-based on screen. */
export default function PageBar({ page, pages, total, perPage, disabled = false, onPage, label = 'Pages' }: Props) {
  const from = total === 0 ? 0 : page * perPage + 1;
  const to = Math.min(total, (page + 1) * perPage);
  return (
    <nav aria-label={label} className="flex flex-col sm:flex-row items-center justify-between gap-2">
      <p className="text-zinc-500 text-xs">Showing {from}–{to} of {total} · Page {page + 1} of {pages}</p>
      <div className="flex items-center gap-1 max-w-full overflow-x-auto no-scrollbar">
        <button type="button" aria-label="Previous page" className={`${BTN} border-surface-border text-zinc-400 hover:text-white`} disabled={disabled || page === 0} onClick={() => onPage(page - 1)}>‹</button>
        {pageItems(page, pages).map((p, i) => (p === null
          ? <span key={`gap-${i}`} className="px-1 text-zinc-600 text-xs" aria-hidden="true">…</span>
          : (
            <button key={p} type="button" aria-label={`Page ${p + 1}`} aria-current={p === page ? 'page' : undefined} disabled={disabled}
              className={`${BTN} ${p === page ? 'bg-brand-500 border-brand-600 text-white' : 'border-surface-border text-zinc-400 hover:text-white'}`} onClick={() => onPage(p)}>{p + 1}</button>
          )))}
        <button type="button" aria-label="Next page" className={`${BTN} border-surface-border text-zinc-400 hover:text-white`} disabled={disabled || page >= pages - 1} onClick={() => onPage(page + 1)}>›</button>
      </div>
    </nav>
  );
}
