import { request } from '../http';
import type { AddonGroup, AddonGroupInput, Category, MenuItem, ReorderEntry, VariantInput } from 'types/restaurant/catalog';

export const listCategories = (signal?: AbortSignal) => request<Category[]>('/categories', { signal });
export const createCategory = (name: string) => request<Category>('/categories', { method: 'POST', json: { name } });
export const renameCategory = (id: number, name: string) => request<void>(`/categories/${id}`, { method: 'PUT', json: { name } });
export const deleteCategory = (id: number) => request<void>(`/categories/${id}`, { method: 'DELETE' });
export const reorderCategories = (order: ReorderEntry[]) => request<void>('/categories/reorder', { method: 'PATCH', json: { order } });

export const listMenu = (signal?: AbortSignal) => request<MenuItem[]>('/menu', { signal });
export const createMenuItem = (form: FormData) => request<MenuItem>('/menu', { method: 'POST', form });
export const updateMenuItem = (id: number, form: FormData) => request<MenuItem>(`/menu/${id}`, { method: 'PUT', form });
export const deleteMenuItem = (id: number) => request<void>(`/menu/${id}`, { method: 'DELETE' });
export const startOfDay = () => request<{ reset: number }>('/menu/start-of-day', { method: 'POST' });
export const reorderMenu = (items: ReorderEntry[]) => request<void>('/menu/reorder', { method: 'PATCH', json: { items } });

export const saveVariants = (itemId: number, variants: VariantInput[]) =>
  request<unknown>(`/menu/${itemId}/variants`, { method: 'PUT', json: { variants } });
export const listAddonGroups = (signal?: AbortSignal) => request<AddonGroup[]>('/menu/addon-groups', { signal });
export const createAddonGroup = (g: AddonGroupInput) => request<AddonGroup>('/menu/addon-groups', { method: 'POST', json: g });
export const updateAddonGroup = (id: number, g: AddonGroupInput) => request<AddonGroup>(`/menu/addon-groups/${id}`, { method: 'PUT', json: g });
export const deleteAddonGroup = (id: number) => request<void>(`/menu/addon-groups/${id}`, { method: 'DELETE' });
export const linkAddonGroups = (itemId: number, groupIds: number[]) =>
  request<unknown>(`/menu/${itemId}/addon-groups`, { method: 'PUT', json: { group_ids: groupIds } });
