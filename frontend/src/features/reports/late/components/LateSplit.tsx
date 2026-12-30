import { SPLIT_METHODS } from 'config/payment';
import type { SplitEntry } from 'lib/reports/payment';

interface Props { splits: SplitEntry[]; sym: string; onChange: (next: SplitEntry[]) => void }

/** What the guest paid in each way. The amounts must add up to the bill; the server works the bill out and says if they do not. */
export default function LateSplit({ splits, sym, onChange }: Props) {
  const update = (i: number, field: keyof SplitEntry, v: string): void => onChange(splits.map((e, idx) => (idx === i ? { ...e, [field]: v } : e)));
  return (
    <div className="mb-3">
      <p className="label">Paid in parts</p>
      {splits.map((s, i) => (
        <div key={i} className="flex gap-2 mb-2 items-center">
          <select aria-label="Method" className="input flex-1" value={s.method} onChange={e => update(i, 'method', e.target.value)}>
            {SPLIT_METHODS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
          <input aria-label={`Amount in ${sym}`} className="input flex-1" type="number" min="0" step="0.01" placeholder={`${sym} 0.00`} value={s.amount} onChange={e => update(i, 'amount', e.target.value)} />
          {splits.length > 2 && <button type="button" aria-label="Remove method" className="btn btn-sm" onClick={() => onChange(splits.filter((_, idx) => idx !== i))}>×</button>}
        </div>
      ))}
      <button type="button" className="btn btn-sm" onClick={() => onChange([...splits, { method: 'cash', amount: '' }])}>+ Add another method</button>
      <p className="text-zinc-500 text-[11px] mt-1.5">The parts must add up to the bill (items plus GST).</p>
    </div>
  );
}
