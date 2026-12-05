import { useCallback, useState } from 'react';
import { listRestaurants, listSubscriptions } from 'api/platform/root.api';
import ChoicePills from 'components/ui/base/ChoicePills';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import { useAsync } from 'hooks/async/useAsync';
import type { RuleMode, StyleRule } from 'types/office/bill-styles';

type Pick = 'default' | RuleMode;
const OPTIONS = [{ value: 'default', label: 'Default' }, { value: 'free', label: 'Free' }, { value: 'hidden', label: 'Hidden' }];
interface Props { title: string; rules: ReadonlyArray<StyleRule>; busy: boolean; onSave: (rules: StyleRule[]) => void; onClose: () => void }

const toPick = (v: string): Pick => (v === 'free' || v === 'hidden' ? v : 'default');

/**
 * Who gets a style free, who never sees it. Default = free when the price is 0, otherwise locked (shown with its price).
 * A rule for a restaurant beats one for its subscription; a rule for one style beats one for every style.
 */
export default function StyleAccess({ title, rules, busy, onSave, onClose }: Props) {
  const plans = useAsync(useCallback((s: AbortSignal) => listSubscriptions(s), []));
  const restaurants = useAsync(useCallback((s: AbortSignal) => listRestaurants(s), []));
  const [modes, setModes] = useState<Record<string, RuleMode>>(() => Object.fromEntries(rules.map(r => [r.target, r.mode])));
  const [adding, setAdding] = useState('');

  const pick = (target: string, v: string): void => setModes((m) => {
    const rest = Object.fromEntries(Object.entries(m).filter(([t]) => t !== target));
    const mode = toPick(v);
    return mode === 'default' ? rest : { ...rest, [target]: mode };
  });
  const nameOf = (target: string): string => restaurants.data?.find(r => `rest:${r.id}` === target)?.name ?? target;
  const picked = Object.keys(modes).filter(t => t.startsWith('rest:'));
  const free = (restaurants.data ?? []).filter(r => !picked.includes(`rest:${r.id}`));

  const row = (target: string, label: string) => (
    <li key={target} className="flex items-center gap-3 py-2 flex-wrap">
      <span className="text-sm text-zinc-200 flex-1 basis-32 min-w-0 truncate">{label}</span>
      <ChoicePills label={`${label} access`} options={OPTIONS} value={modes[target] ?? 'default'} onChange={v => pick(target, v)} />
    </li>
  );

  return (
    <Modal title={title} className="max-w-lg" sheet showClose onClose={onClose}>
      <div className="space-y-4">
        <h3 className="font-bold text-white text-base pr-10">{title}</h3>
        {plans.data === null ? <Spinner className="w-4 h-4 border-zinc-700 border-t-brand-500" /> : (
          <div>
            <p className="label">Subscriptions</p>
            <ul className="divide-y divide-surface-border/60">{plans.data.map(p => row(`plan:${p.slug}`, p.name))}</ul>
          </div>
        )}
        <div>
          <p className="label">Single restaurants (for example one you unlocked by hand)</p>
          <ul className="divide-y divide-surface-border/60">{picked.map(t => row(t, nameOf(t)))}</ul>
          <select aria-label="Add a restaurant" className="input mt-2 text-xs" value={adding} onChange={e => { setAdding(''); if (e.target.value) pick(e.target.value, 'free'); }}>
            <option value="">+ Add a restaurant…</option>
            {free.map(r => <option key={r.id} value={`rest:${r.id}`}>{r.name}</option>)}
          </select>
        </div>
        <p className="text-zinc-600 text-[11px]">Default: free when the price is 0, otherwise shown locked with its price. Hidden: the restaurant never sees it.</p>
        <button type="button" className="btn btn-brand w-full" disabled={busy}
          onClick={() => onSave(Object.entries(modes).map(([target, mode]) => ({ target, mode })))}>{busy ? <><Spinner />Saving…</> : 'Save access'}</button>
      </div>
    </Modal>
  );
}
