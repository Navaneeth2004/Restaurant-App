interface Props { count: string; start: string; onCount: (v: string) => void; onStart: (v: string) => void }

const digits = (s: string): string => s.replace(/\D/g, '').slice(0, 6);

/** Optional portion count ("100 Alfaham today"). Empty = the item is not counted and sells as before. */
export default function CountFields({ count, start, onCount, onStart }: Props) {
  return (
    <div className="rounded-lg border border-surface-border p-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Portions (optional)</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0"><label className="label" htmlFor="mi-count">Left now</label><input id="mi-count" className="input" inputMode="numeric" placeholder="Off" value={count} onChange={e => onCount(digits(e.target.value))} /></div>
        <div className="min-w-0"><label className="label" htmlFor="mi-start">Daily start</label><input id="mi-start" className="input" inputMode="numeric" placeholder="Off" value={start} onChange={e => onStart(digits(e.target.value))} /></div>
      </div>
      <p className="text-zinc-600 text-[10px] mt-2 leading-relaxed">Sold Out at 0, and no more than what is left can be ordered. Empty = not counted.</p>
    </div>
  );
}
