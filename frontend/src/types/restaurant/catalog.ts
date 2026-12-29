export interface Category { id: number; name: string; sort_order: number }
export interface MenuItem {
  id: number; name: string; description: string; price: number;
  category_id: number; category_name: string; image_path: string | null;
  available: number; // 0 | 1 (SQLite)
  /** The kitchen that makes it; null = the main kitchen. */
  kitchen_id?: number | null;
  /** Portions left today; null = not counted. At 0 or less the item is Sold Out. */
  stock_count?: number | null;
  /** What "Start of day" sets the count back to; null = none. */
  stock_start?: number | null;
}
export interface ReorderEntry { id: number | string; sort_order: number }
