import { useFeatures } from 'state/features/useFeatures';
import { FEATURE } from 'state/features/feature-keys';
import type { MenuItem } from 'types/restaurant/catalog';

interface Props { items: ReadonlyArray<MenuItem>; busy: boolean; onStart: () => void }

/** Resets every counted item that has a start amount; shown only when the counts feature is on and some item has one. */
export default function StartOfDay({ items, busy, onStart }: Props) {
  const on = useFeatures().isOn(FEATURE.inventoryCounts);
  const n = items.filter(i => i.stock_start != null).length;
  if (!on || n === 0) return null;
  return <button type="button" className="btn btn-sm" disabled={busy} onClick={onStart} title="Set every counted item back to its start amount">Start of day ({n})</button>;
}
