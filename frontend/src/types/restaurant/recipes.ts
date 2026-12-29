import type { Unit } from './inventory';

export interface RecipeConfig { allowed: boolean; enabled: boolean; auto_soldout: boolean }
export interface Dish {
  id: number; name: string; category: string; price: number; has_recipe: boolean; lines: number;
  cost: number | null; margin: number | null; margin_pct: number | null;
  /** portions and money sold in the last 30 days */
  sold: number; revenue: number;
}
export interface Coverage { dishes: number; with_recipe: number; days: number; top_count: number; top_with_recipe: number; sales_covered_pct: number | null }
export interface RecipeList { dishes: Dish[]; coverage: Coverage }
export interface RecipeLine { ingredient_id: number; name: string; unit: Unit; quantity: number; cost: number; line_cost: number }
export interface Recipe { id: number; name: string; price: number; lines: RecipeLine[]; cost: number; margin: number; margin_pct: number | null }
/** quantity per portion, typed in the ingredient's own unit */
export interface RecipeLineInput { ingredient_id: number; quantity: string }
