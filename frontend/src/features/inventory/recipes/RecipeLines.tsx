import { formatMoney } from 'lib/format/money';
import type { Ingredient } from 'types/restaurant/inventory';
import { decimal } from '../format';

export interface Row { ingredient_id: string; quantity: string }
interface Props { rows: ReadonlyArray<Row>; ingredients: ReadonlyArray<Ingredient>; sym: string; onChange: (rows: Row[]) => void }

/** The ingredients of one portion: which, and how much of it in its own unit. */
export default function RecipeLines({ rows, ingredients, sym, onChange }: Props) {
  const byId = new Map(ingredients.map(i => [String(i.id), i]));
  const set = (n: number, patch: Partial<Row>): void => onChange(rows.map((r, i) => (i === n ? { ...r, ...patch } : r)));
  const taken = new Set(rows.map(r => r.ingredient_id));
  return (
    <ul className="space-y-2">
      {rows.map((r, n) => {
        const ing = byId.get(r.ingredient_id);
        const cost = ing && ing.cost !== undefined ? (Number(r.quantity) || 0) * ing.cost : 0;
        return (
          <li key={n} className="grid grid-cols-[1fr_5.5rem_auto] sm:grid-cols-[1fr_7rem_5rem_auto] gap-2 items-center">
            <select aria-label="Ingredient" className="input min-w-0" value={r.ingredient_id} onChange={e => set(n, { ingredient_id: e.target.value })}>
              <option value="">Choose ingredient</option>
              {ingredients.filter(i => String(i.id) === r.ingredient_id || !taken.has(String(i.id))).map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <div className="relative">
              <input aria-label="Amount per portion" className="input !pr-9" inputMode="decimal" placeholder="0" value={r.quantity} onChange={e => set(n, { quantity: decimal(e.target.value) })} />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-zinc-500 pointer-events-none">{ing ? ing.unit : ''}</span>
            </div>
            <span className="hidden sm:block text-right text-xs font-mono text-zinc-400">{ing ? formatMoney(cost, sym) : ''}</span>
            <button type="button" aria-label="Remove ingredient" className="text-zinc-500 hover:text-red-400 px-1 text-lg leading-none" onClick={() => onChange(rows.filter((_, i) => i !== n))}>×</button>
          </li>
        );
      })}
    </ul>
  );
}
