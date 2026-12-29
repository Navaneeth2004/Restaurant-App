import { request } from '../http';
import type { Count, Ingredient, IngredientForm, InventoryList, ReceiveLine, StockMove } from 'types/restaurant/inventory';

export const listInventory = (signal?: AbortSignal) => request<InventoryList>('/inventory', { signal });
export const createIngredient = (f: IngredientForm) => request<Ingredient>('/inventory/ingredients', { method: 'POST', json: f });
export const updateIngredient = (id: number, f: IngredientForm) => request<Ingredient>(`/inventory/ingredients/${id}`, { method: 'PUT', json: f });
export const removeIngredient = (id: number) => request<void>(`/inventory/ingredients/${id}`, { method: 'DELETE' });
export const ingredientHistory = (id: number, signal?: AbortSignal) => request<StockMove[]>(`/inventory/ingredients/${id}/history`, { signal });
export const receiveStock = (lines: ReceiveLine[], supplier: string) => request<InventoryList>('/inventory/receive', { method: 'POST', json: { lines, supplier } });
export const recordWastage = (ingredient_id: number, quantity: string, reason: string) => request<Ingredient>('/inventory/wastage', { method: 'POST', json: { ingredient_id, quantity, reason } });
export const submitStocktake = (counts: Count[]) => request<InventoryList & { corrected: number }>('/inventory/stocktake', { method: 'POST', json: { counts } });
