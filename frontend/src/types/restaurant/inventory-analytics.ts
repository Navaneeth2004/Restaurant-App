import type { Coverage } from './recipes';
import type { Unit } from './inventory';

export interface Attention { level: 'bad' | 'warn' | 'info'; kind: string; text: string; ingredient_id?: number }
export interface Summary {
  ingredients: number; stock_value: number; purchases_value: number; wastage_value: number; wastage_pct: number | null; used_value: number;
  low_count: number; out_count: number; sales: number; items_sold: number; bills: number;
}
export interface StockLine { id: number; name: string; unit: Unit; stock: number; low: boolean; empty: boolean; cost: number; value: number }
export interface PurchaseLine { id: number; name: string; unit: Unit; quantity: number; value: number; deliveries: number }
export interface PriceChange { id: number; name: string; unit: Unit; from: number; to: number; pct: number; at: string }
export interface Purchases {
  total_value: number; unpriced: number; by_ingredient: PurchaseLine[]; by_supplier: Array<{ supplier: string; value: number; deliveries: number }>;
  daily: Array<{ date: string; value: number }>; price_changes: PriceChange[];
}
export interface Wastage {
  total_value: number; pct_of_purchases: number | null;
  by_ingredient: Array<{ id: number; name: string; unit: Unit; quantity: number; value: number; events: number }>;
  by_reason: Array<{ reason: string; events: number; value: number }>; by_person: Array<{ name: string; events: number; value: number }>;
  daily: Array<{ date: string; value: number }>;
}
export interface UsageLine {
  id: number; name: string; unit: Unit; stock: number; used: number; used_value: number; per_day: number | null; days_left: number | null;
  last_counted: string | null; reorder: boolean;
}
export interface StocktakeLine { id: number; name: string; unit: Unit; at: string; by: string; expected: number; counted: number; diff: number; used: number; days: number; value: number }
export interface SoldItem { name: string; qty_sold: number; revenue: number; share: number }
export interface CountedDay { day: string; name: string; start: number; sold: number; left: number; sold_out_at: string | null; leftover: number | null; leftover_value: number }
export interface CountedItem { name: string; days: number; sold: number; started: number; days_sold_out: number; leftover: number; leftover_value: number; avg_sold: number }
export interface Sold {
  summary: { sales: number; bills: number; items_sold: number; avg_bill: number }; items: SoldItem[];
  daily: Array<{ date: string; sales: number; bills: number; items_sold: number }>; counted_days: CountedDay[]; counted_items: CountedItem[]; currency: string;
}
export interface DishCost { id: number; name: string; sold: number; revenue: number; cost: number; cost_pct: number | null }
export interface IngredientUse { id: number; name: string; unit: Unit; expected_used: number; used_value: number; counted_gap: number; gap_value: number }
/** What the recipes add (only when recipes are switched on). counted_gap < 0: a stocktake found less than the sales explain. */
export interface RecipeStats {
  available: true;
  summary: { cost: number; sales: number; food_cost_pct: number | null; gap_value: number; costed_dishes: number };
  coverage: Coverage; by_dish: DishCost[]; by_ingredient: IngredientUse[]; daily: Array<{ date: string; cost: number }>;
  missing: Array<{ id: number; name: string; sold: number; revenue: number }>;
}
export interface Analytics {
  period: { from: string; to: string }; currency: string; summary: Summary; attention: Attention[]; stock: StockLine[];
  purchases: Purchases; wastage: Wastage; usage: UsageLine[]; stocktakes: StocktakeLine[]; sold: Sold; recipes: RecipeStats | { available: false };
}
export interface LedgerRow {
  id: number; at: string; day: string; ingredient_id: number; name: string; unit: Unit; reason: string; quantity: number;
  price: number; value: number; supplier: string; note: string; by: string;
}
export interface Ledger { total: number; page_size: number; rows: LedgerRow[] }
export interface Series {
  id: number; name: string; unit: Unit; days: Array<{ date: string; stock: number }>; low_level: number; purchased: number; wasted: number;
  prices: Array<{ at: string; price: number }>;
}
export interface LedgerFilter { ingredient_id: string; reason: string; by: string; page: number }
