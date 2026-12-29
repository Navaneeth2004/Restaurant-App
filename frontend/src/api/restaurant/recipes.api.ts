import { request } from '../http';
import type { Recipe, RecipeConfig, RecipeLineInput, RecipeList } from 'types/restaurant/recipes';

export const recipeConfig = (signal?: AbortSignal) => request<RecipeConfig>('/inventory/recipes/config', { signal });
export const setRecipeConfig = (c: Partial<Pick<RecipeConfig, 'enabled' | 'auto_soldout'>>) => request<RecipeConfig>('/inventory/recipes/config', { method: 'PUT', json: c });
export const listRecipes = (signal?: AbortSignal) => request<RecipeList>('/inventory/recipes', { signal });
export const getRecipe = (id: number, signal?: AbortSignal) => request<Recipe>(`/inventory/recipes/${id}`, { signal });
export const saveRecipe = (id: number, lines: RecipeLineInput[]) => request<Recipe>(`/inventory/recipes/${id}`, { method: 'PUT', json: { lines } });
export const copyRecipe = (id: number, fromId: number) => request<Recipe>(`/inventory/recipes/${id}/copy`, { method: 'POST', json: { from_id: fromId } });
