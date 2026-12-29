import { useCallback, useEffect, useState } from 'react';
import { copyRecipe, getRecipe, saveRecipe } from 'api/restaurant/recipes.api';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import Spinner from 'components/ui/feedback/Spinner';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { formatMoney } from 'lib/format/money';
import type { Ingredient } from 'types/restaurant/inventory';
import type { Dish, Recipe } from 'types/restaurant/recipes';
import RecipeLines, { type Row } from './RecipeLines';

interface Props { dish: Dish; dishes: ReadonlyArray<Dish>; ingredients: ReadonlyArray<Ingredient>; sym: string; onClose: () => void; onSaved: () => void }
const toRows = (r: Recipe): Row[] => r.lines.map(l => ({ ingredient_id: String(l.ingredient_id), quantity: String(l.quantity) }));

/** One dish's recipe: its ingredients per portion, the live cost and margin, and a copy from another dish. */
export default function RecipeModal({ dish, dishes, ingredients, sym, onClose, onSaved }: Props) {
  const load = useCallback((s: AbortSignal) => getRecipe(dish.id, s), [dish.id]);
  const rec = useAsync(load);
  const { busy, run } = useToastAction();
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { if (rec.data) setRows(toRows(rec.data)); }, [rec.data]);

  const byId = new Map(ingredients.map(i => [String(i.id), i]));
  const cost = rows.reduce((s, r) => { const i = byId.get(r.ingredient_id); return s + (i && i.cost !== undefined ? (Number(r.quantity) || 0) * i.cost : 0); }, 0);
  const margin = dish.price - cost;
  const marginPct = dish.price > 0 ? Math.round((margin / dish.price) * 1000) / 10 : null;
  const filled = rows.filter(r => r.ingredient_id && Number(r.quantity) > 0);
  const incomplete = rows.length !== filled.length;
  const copyable = dishes.filter(d => d.has_recipe && d.id !== dish.id);

  const save = async (): Promise<void> => {
    const lines = filled.map(r => ({ ingredient_id: Number(r.ingredient_id), quantity: r.quantity }));
    if (await run(() => saveRecipe(dish.id, lines), { success: lines.length ? 'Recipe saved' : 'Recipe removed', failure: 'Could not save the recipe' })) { onSaved(); onClose(); }
  };
  const copyFrom = async (fromId: number): Promise<void> => {
    if (await run(() => copyRecipe(dish.id, fromId), { failure: 'Could not copy the recipe' })) rec.reload();
  };

  return (
    <Modal title={`Recipe: ${dish.name}`} className="max-w-xl" onClose={onClose}>
      <div className="space-y-4">
        <div><h3 className="font-bold text-white text-base">{dish.name}</h3><p className="text-zinc-500 text-xs">What one portion uses. Selling price {formatMoney(dish.price, sym)}.</p></div>
        {rec.loading && !rec.data && <p className="text-zinc-500 text-xs">Loading</p>}
        <ErrorNotice error={rec.error} onRetry={rec.reload} fallback="Could not load the recipe" />
        {rec.data && (
          <>
            {ingredients.length === 0 && <p className="text-xs text-amber-400">Add your ingredients in the Stock tab first.</p>}
            <RecipeLines rows={rows} ingredients={ingredients} sym={sym} onChange={setRows} />
            <button type="button" className="text-xs font-semibold text-brand-400 hover:underline" onClick={() => setRows([...rows, { ingredient_id: '', quantity: '' }])} disabled={ingredients.length === 0}>+ Add ingredient</button>
            {copyable.length > 0 && (
              <select aria-label="Copy recipe from" className="input" value="" disabled={busy} onChange={e => { if (e.target.value) void copyFrom(Number(e.target.value)); }}>
                <option value="">Copy the recipe of another dish</option>
                {copyable.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>)}
            <div className="rounded-lg bg-surface-raised border border-surface-border px-3 py-2.5 flex flex-wrap gap-x-6 gap-y-1 text-xs">
              <span className="text-zinc-400">Cost per portion <b className="text-white font-mono">{formatMoney(cost, sym)}</b></span>
              <span className="text-zinc-400">You earn <b className={`font-mono ${margin < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{formatMoney(margin, sym)}{marginPct === null ? '' : ` (${marginPct}%)`}</b></span>
            </div>
            {incomplete && <p className="text-[11px] text-amber-400">Rows without an ingredient or an amount are left out when you save.</p>}
          </>)}
        <div className="flex gap-2">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-brand flex-1" onClick={() => { void save(); }} disabled={busy || !rec.data}>{busy ? <Spinner /> : 'Save recipe'}</button>
        </div>
      </div>
    </Modal>
  );
}
