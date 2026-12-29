export type Unit = 'kg' | 'g' | 'l' | 'ml' | 'pcs';

/** Amounts are in the ingredient's own unit. */
export interface Ingredient {
  id: number; name: string; unit: Unit; stock: number; low_level: number;
  /** only the admin is sent costs */
  cost?: number;
  /** at or below the low-stock level */
  low: boolean; empty: boolean;
}
export interface InventoryList { ingredients: Ingredient[]; low_count: number; units: Unit[]; can_manage: boolean }
export interface StockMove {
  id: number; reason: 'opening' | 'purchase' | 'wastage' | 'stocktake' | 'adjustment' | 'sale' | 'sale_return';
  quantity: number; unit_cost: number | null; supplier: string; note: string; by: string; at: string;
}
export interface IngredientForm { name: string; unit: Unit; low_level: string; cost: string; opening?: string }
export interface ReceiveLine { ingredient_id: number; quantity: string; cost: string }
export interface Count { ingredient_id: number; counted: string }
