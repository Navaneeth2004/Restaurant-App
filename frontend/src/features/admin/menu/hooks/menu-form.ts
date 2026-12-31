import type { MenuItem, TaxMode, VariantInput } from 'types/restaurant/catalog';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** A portion as typed in the form (numbers stay text until saved). */
export interface VariantRow { id?: number; name: string; price: string; factor: string; available: boolean }
export const blankVariant = (): VariantRow => ({ name: '', price: '', factor: '1', available: true });

export interface MenuFormValues {
  name: string; description: string; price: string; categoryId: string; available: boolean; kitchenId: string;
  /** Portions left / start-of-day amount; '' = not counted. */
  stockCount: string; stockStart: string;
  /** GST: 'gst' with the item's own rate ('' = the restaurant's rate), or 'none' for items outside GST (liquor ...). */
  taxMode: TaxMode; taxPercent: string;
  /** 'weight' = the price is per `unit` and the weight is typed when ordering. `openMax` ('' = off) = the price is typed, up to this. */
  soldBy: 'unit' | 'weight'; unit: string; openMax: string; openMin: string;
  /** What the waiter types or a scanner reads to add the item ('' = none). */
  shortCode: string;
  variants: VariantRow[]; groupIds: number[];
  image: File | null;
}

/** The form's starting values for an item (or a new item). */
export function startValues(item: MenuItem | undefined, categoryId: string): MenuFormValues {
  return {
    name: item?.name ?? '', description: item?.description ?? '', price: item ? String(item.price) : '', categoryId, available: item ? Boolean(item.available) : true,
    kitchenId: item?.kitchen_id ? String(item.kitchen_id) : '', image: null,
    stockCount: item?.stock_count == null ? '' : String(Math.max(0, item.stock_count)), stockStart: item?.stock_start == null ? '' : String(item.stock_start),
    taxMode: item?.tax_mode === 'none' ? 'none' : 'gst', taxPercent: item?.tax_percent == null ? '' : String(item.tax_percent),
    soldBy: item?.sold_by === 'weight' ? 'weight' : 'unit', unit: item?.unit || 'kg', openMax: item?.open_max == null ? '' : String(item.open_max),
    openMin: item?.open_min == null ? '' : String(item.open_min), shortCode: item?.short_code ?? '',
    variants: (item?.variants ?? []).map(v => ({ id: v.id, name: v.name, price: String(v.price), factor: String(v.portion_factor), available: !!v.available })),
    groupIds: (item?.addon_groups ?? []).map(g => g.id),
  };
}

/** An item has a price of its own unless its sizes carry the prices, or the price is typed when ordering. */
export const needsPrice = (v: Pick<MenuFormValues, 'variants' | 'openMax'>): boolean => v.variants.length === 0 && v.openMax.trim() === '';

/** What is stored as the item's own price: the typed one, else the cheapest size (shown as "from"), else 0 for an open price. */
function basePrice(v: MenuFormValues): string {
  if (needsPrice(v)) return v.price.trim();
  const sizes = v.variants.map(r => Number(r.price)).filter(Number.isFinite);
  return String(sizes.length ? Math.min(...sizes) : 0);
}

const moneyOk = (s: string): boolean => s.trim() !== '' && Number.isFinite(Number(s)) && Number(s) >= 0;

/** The portions as the server wants them. */
export const variantInputs = (rows: ReadonlyArray<VariantRow>): VariantInput[] =>
  rows.map(r => ({ id: r.id, name: r.name.trim(), price: Number(r.price), portion_factor: Number(r.factor), available: r.available }));

function validateSale(v: MenuFormValues): string | null {
  if (v.taxMode === 'gst' && v.taxPercent.trim() !== '' && !(Number(v.taxPercent) >= 0 && Number(v.taxPercent) <= 100)) return 'The GST rate must be between 0 and 100.';
  if (v.soldBy === 'weight' && v.openMax.trim() !== '') return 'An item cannot be sold by weight and have an open price.';
  if (v.openMax.trim() !== '' && !(Number(v.openMax) > 0)) return 'Enter the highest price that can be typed for an open-price item.';
  if (v.openMin.trim() !== '' && !(Number(v.openMin) > 0 && Number(v.openMin) < Number(v.openMax))) return 'The lowest price must be more than 0 and less than the highest.';
  if (v.shortCode.trim() !== '' && !/^[A-Za-z0-9]{1,8}$/.test(v.shortCode.trim())) return 'A short code is up to 8 letters or digits, with no spaces.';
  if ((v.soldBy === 'weight' || v.openMax.trim() !== '') && v.variants.length > 0) return 'Portions cannot be used with weight or open-price items.';
  const names = new Set<string>();
  for (const r of v.variants) {
    const key = r.name.trim().toLowerCase();
    if (!key) return 'Every portion needs a name (for example Half).';
    if (names.has(key)) return `Two portions are both called "${r.name.trim()}".`;
    names.add(key);
    if (!moneyOk(r.price)) return `Enter the price of "${r.name.trim()}".`;
    if (!(Number(r.factor) > 0 && Number(r.factor) <= 100)) return `The stock share of "${r.name.trim()}" must be more than 0 (half = 0.5).`;
  }
  return null;
}

/** null when valid, otherwise the message to show under the form. */
export function validateMenuForm(v: MenuFormValues): string | null {
  if (!v.name.trim()) return 'Please enter a name.';
  const price = Number(v.price);
  if (needsPrice(v) && (v.price.trim() === '' || !Number.isFinite(price) || price < 0)) return v.soldBy === 'weight' ? 'Enter the price per kg or litre (0 or more).' : 'Enter a valid price (0 or more).';
  if (!v.categoryId) return 'Choose a category.';
  const whole = (s: string): boolean => s.trim() === '' || (/^\d+$/.test(s.trim()) && Number(s) <= 100000);
  if (!whole(v.stockCount) || !whole(v.stockStart)) return 'Portion counts must be whole numbers (0 or more).';
  if (v.image && v.image.size > MAX_IMAGE_BYTES) return 'The photo is larger than 5 MB.';
  return validateSale(v);
}

/** Multipart body. The server keeps the existing photo unless a new file is sent (it has no way to remove one). */
export function buildMenuFormData(v: MenuFormValues): FormData {
  const fd = new FormData();
  fd.append('name', v.name.trim());
  fd.append('description', v.description.trim());
  fd.append('price', basePrice(v));
  fd.append('category_id', v.categoryId);
  fd.append('available', String(v.available));
  fd.append('kitchen_id', v.kitchenId); // empty = the main kitchen
  fd.append('stock_count', v.stockCount.trim()); // empty = not counted
  fd.append('stock_start', v.stockStart.trim());
  fd.append('tax_mode', v.taxMode);
  fd.append('tax_percent', v.taxMode === 'none' ? '' : v.taxPercent.trim()); // empty = the restaurant's rate
  fd.append('sold_by', v.soldBy);
  fd.append('unit', v.soldBy === 'weight' ? v.unit : '');
  fd.append('open_max', v.openMax.trim()); // empty = a normal priced item
  fd.append('open_min', v.openMax.trim() === '' ? '' : v.openMin.trim()); // empty = no lowest price
  fd.append('short_code', v.shortCode.trim());
  if (v.image) fd.append('image', v.image);
  return fd;
}
