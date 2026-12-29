import { useState } from 'react';
import ChoicePills from 'components/ui/base/ChoicePills';
import Toggle from 'components/ui/base/Toggle';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useSettings } from 'state/settings/useSettings';
import type { Dish, RecipeConfig } from 'types/restaurant/recipes';
import { useInventory } from '../hooks/useInventory';
import Coverage from './Coverage';
import DishRow from './DishRow';
import RecipeModal from './RecipeModal';
import { useRecipeList } from './useRecipeList';

const FILTERS = [{ value: 'all', label: 'All dishes' }, { value: 'none', label: 'No recipe' }, { value: 'has', label: 'With recipe' }];
interface Props { config: RecipeConfig; busy: boolean; onChange: (c: Partial<Pick<RecipeConfig, 'enabled' | 'auto_soldout'>>, success: string) => Promise<void> }

/** The switched-on side of Recipes: the options, how far the recipes reach, and the dishes to give a recipe. */
export default function RecipeBoard({ config, busy, onChange }: Props) {
  const list = useRecipeList();
  const inv = useInventory();
  const sym = useSettings().currency_symbol || '₹';
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Dish | null>(null);
  const shown = list.dishes.filter(d => (filter === 'all' || (filter === 'has') === d.has_recipe) && d.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-surface-border bg-surface-card p-4 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">Mark a dish Sold Out when an ingredient runs out</p>
          <p className="text-[11px] text-zinc-500">Only dishes that have a recipe. It comes back by itself when you receive stock.</p>
        </div>
        <Toggle enabled={config.auto_soldout} label="Mark dishes Sold Out when an ingredient runs out" onChange={() => { if (!busy) void onChange({ auto_soldout: !config.auto_soldout }, 'Saved'); }} />
      </section>
      {list.coverage && <Coverage c={list.coverage} />}
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <ChoicePills label="Show dishes" options={FILTERS} value={filter} onChange={setFilter} scroll />
        <input className="input sm:max-w-xs" type="search" aria-label="Search dishes" placeholder="Search dishes" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {list.loading && <PageSpinner />}
      <ErrorNotice error={list.error} onRetry={list.reload} fallback="Could not load the dishes" />
      {!list.loading && shown.length === 0 && <p className="text-xs text-zinc-600 text-center py-6">No dishes to show.</p>}
      <ul className="rounded-xl border border-surface-border bg-surface-card divide-y divide-surface-border overflow-hidden">
        {shown.map(d => <DishRow key={d.id} d={d} sym={sym} onOpen={() => setOpen(d)} />)}
      </ul>
      <button type="button" className="text-[11px] text-zinc-500 hover:text-zinc-300 underline" onClick={() => { void onChange({ enabled: false }, 'Recipes are off. Your recipes are kept.'); }}>Turn recipes off</button>
      {open && <RecipeModal dish={open} dishes={list.dishes} ingredients={inv.ingredients} sym={sym} onClose={() => setOpen(null)} onSaved={list.reload} />}
    </div>
  );
}
