import type { AvailableBillStyle } from 'types/core/bill-style';

interface Props { styles: ReadonlyArray<AvailableBillStyle>; value: string; standard: string; busy: boolean; onPick: (value: string) => void }

/** Parcel bills may look different from the others (for example a token and a "collect at the counter" line). */
export default function ParcelStyleRow({ styles, value, standard, busy, onPick }: Props) {
  return (
    <label className="flex items-center gap-2 flex-wrap mt-2 text-sm text-zinc-400">
      <span className="flex-shrink-0">Parcel bills:</span>
      <select aria-label="Style for parcel bills" className="input py-1.5 text-xs flex-1 min-w-0 max-w-xs" value={value} disabled={busy} onChange={e => onPick(e.target.value)}>
        <option value="">Same as the other bills</option>
        <option value={standard}>Standard bill</option>
        {styles.filter(s => s.state === 'free').map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}
      </select>
    </label>
  );
}
