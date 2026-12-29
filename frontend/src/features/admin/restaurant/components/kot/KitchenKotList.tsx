import Toggle from 'components/ui/base/Toggle';
import type { Kitchen } from 'types/restaurant/kitchens';

interface Props {
  kitchens: ReadonlyArray<Kitchen>;
  /** Choices not saved yet, by kitchen id. */
  edits: Record<number, boolean>;
  onChoose: (id: number, enabled: boolean, saved: boolean) => void;
}

/** With several kitchens each one chooses whether it uses printed tickets; a kitchen that does not keeps its screen. Saved with Save Settings. */
export default function KitchenKotList({ kitchens, edits, onChoose }: Props) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Kitchens that print tickets</p>
      {kitchens.map(k => {
        const saved = k.kot_enabled === 1;
        const on = edits[k.id] ?? saved;
        return (
          <div key={k.id} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-zinc-200 truncate">{k.name}</p>
              <p className="text-[11px] text-zinc-600">{on ? 'Prints tickets' : 'Uses the kitchen screen only'}</p>
            </div>
            <Toggle enabled={on} label={`${k.name} prints tickets`} onChange={() => onChoose(k.id, !on, saved)} />
          </div>
        );
      })}
    </div>
  );
}
