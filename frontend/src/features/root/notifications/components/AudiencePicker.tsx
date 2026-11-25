import { useCallback, useMemo, useState } from 'react';
import { listRestaurants, listSubscriptions } from 'api/platform/root.api';
import ChoicePills from 'components/ui/base/ChoicePills';
import { useAsync } from 'hooks/async/useAsync';
import { AudienceType, toggleValue } from '../hooks/compose-form';

const TYPES: ReadonlyArray<{ value: AudienceType; label: string }> = [{ value: 'all', label: 'Everyone' }, { value: 'plans', label: 'Subscriptions' }, { value: 'restaurants', label: 'Restaurants' }];
interface Props { type: AudienceType; values: string[]; onChange: (type: AudienceType, values: string[]) => void }

/** Who gets it: everyone, chosen subscriptions, or chosen restaurants. */
export default function AudiencePicker({ type, values, onChange }: Props) {
  const loadPlans = useCallback((s: AbortSignal) => listSubscriptions(s), []);
  const loadRestaurants = useCallback((s: AbortSignal) => listRestaurants(s), []);
  const plans = useAsync(loadPlans);
  const restaurants = useAsync(loadRestaurants);
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (restaurants.data ?? []).filter(r => !needle || `${r.name} ${r.id}`.toLowerCase().includes(needle));
  }, [restaurants.data, q]);

  const row = (key: string, label: string, hint?: string) => (
    <li key={key}>
      <label className="flex items-center gap-2 px-2 py-1 text-xs text-zinc-200 hover:bg-surface-raised rounded cursor-pointer">
        <input type="checkbox" checked={values.includes(key)} onChange={() => onChange(type, toggleValue(values, key))} />
        <span className="truncate">{label}</span>{hint && <span className="text-zinc-600 font-mono text-[10px]">{hint}</span>}
      </label>
    </li>
  );

  return (
    <div className="space-y-2">
      <ChoicePills label="Audience" options={TYPES} value={type} onChange={v => onChange(TYPES.find(t => t.value === v)?.value ?? 'all', [])} />
      {type === 'plans' && <ul className="max-h-40 overflow-y-auto rounded-lg border border-surface-border p-1">{(plans.data ?? []).map(p => row(p.slug, p.name, `${p.restaurants}`))}</ul>}
      {type === 'restaurants' && (
        <>
          <input aria-label="Search restaurants to pick" className="input py-1.5 text-xs" placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} />
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-surface-border p-1">{shown.map(r => row(r.id, r.name, r.id))}</ul>
        </>
      )}
      {type !== 'all' && <p className="text-zinc-500 text-[11px]">{values.length} selected</p>}
    </div>
  );
}
