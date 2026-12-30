import Section from 'features/admin/menu/components/form/Section';
import type { AddonGroup } from 'types/restaurant/catalog';

interface Props { groups: ReadonlyArray<AddonGroup>; picked: ReadonlyArray<number>; onChange: (ids: number[]) => void }

/** Which add-on groups (Extras, Spice level ...) this item offers. The groups themselves are made under "Add-ons". */
export default function AddonLinks({ groups, picked, onChange }: Props) {
  if (groups.length === 0) return null;
  const toggle = (id: number): void => onChange(picked.includes(id) ? picked.filter(x => x !== id) : [...picked, id]);
  return (
    <Section title="Add-ons offered" hint="Tick the groups this item offers. * = the guest must choose.">
      <div className="flex flex-wrap gap-2">
        {groups.map(g => (
          <label key={g.id} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs cursor-pointer ${picked.includes(g.id) ? 'border-brand-500 bg-brand-500/15 text-white' : 'border-surface-border text-zinc-400'}`}>
            <input type="checkbox" className="accent-brand-500" checked={picked.includes(g.id)} onChange={() => toggle(g.id)} />{g.name}{g.required ? ' *' : ''}
          </label>
        ))}
      </div>
    </Section>
  );
}
