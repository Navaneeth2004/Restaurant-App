export interface Category { id: number; name: string; sort_order: number }
/** A portion of an item (Quarter, Half, Full). `portion_factor` is the share of one portion's stock it uses (half = 0.5). */
export interface MenuVariant { id: number; name: string; price: number; portion_factor: number; available: number }
export interface MenuAddon { id: number; name: string; price: number; available: number }
/** Extras offered with an item. `required` = one must be chosen; `multiple` = more than one may be. */
export interface AddonGroup { id: number; name: string; required: number; multiple: number; addons: MenuAddon[] }
export type TaxMode = 'gst' | 'none';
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
  variants?: MenuVariant[];
  addon_groups?: AddonGroup[];
  /** This item's own GST rate (null = the restaurant's rate) and whether it is outside GST ('none', e.g. liquor). */
  tax_percent?: number | null; tax_mode?: TaxMode;
  /** 'weight' = priced per `unit` (kg) and ordered by weight. */
  sold_by?: 'unit' | 'weight'; unit?: string | null;
  /** Set = an open-price item: the price is typed when ordering, up to this amount. */
  open_max?: number | null;
  /** 1 = the price changes every day and is set on the "Today's prices" screen. `price_stale` = it was not set today. */
  daily_price?: number;
  price_stale?: boolean;
  /** The lowest price that may be typed for an open-price item (null = no lowest). */
  open_min?: number | null;
  /** What a waiter types, or a scanner reads, to add the item (letters and digits, unique). */
  short_code?: string | null;
}
export interface VariantInput { id?: number; name: string; price: number; portion_factor: number; available: boolean }
export interface AddonGroupInput { name: string; required: boolean; multiple: boolean; addons: { id?: number; name: string; price: number; available: boolean }[] }
export interface ReorderEntry { id: number | string; sort_order: number }
