export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface MenuFormValues {
  name: string; description: string; price: string; categoryId: string; available: boolean; kitchenId: string;
  /** Portions left / start-of-day amount; '' = not counted. */
  stockCount: string; stockStart: string;
  image: File | null;
}

/** null when valid, otherwise the message to show under the form. */
export function validateMenuForm(v: MenuFormValues): string | null {
  if (!v.name.trim()) return 'Please enter a name.';
  const price = Number(v.price);
  if (v.price.trim() === '' || !Number.isFinite(price) || price < 0) return 'Enter a valid price (0 or more).';
  if (!v.categoryId) return 'Choose a category.';
  const whole = (s: string): boolean => s.trim() === '' || (/^\d+$/.test(s.trim()) && Number(s) <= 100000);
  if (!whole(v.stockCount) || !whole(v.stockStart)) return 'Portion counts must be whole numbers (0 or more).';
  if (v.image && v.image.size > MAX_IMAGE_BYTES) return 'The photo is larger than 5 MB.';
  return null;
}

/** Multipart body. The server keeps the existing photo unless a new file is sent (it has no way to remove one). */
export function buildMenuFormData(v: MenuFormValues): FormData {
  const fd = new FormData();
  fd.append('name', v.name.trim());
  fd.append('description', v.description.trim());
  fd.append('price', v.price.trim());
  fd.append('category_id', v.categoryId);
  fd.append('available', String(v.available));
  fd.append('kitchen_id', v.kitchenId); // empty = the main kitchen
  fd.append('stock_count', v.stockCount.trim()); // empty = not counted
  fd.append('stock_start', v.stockStart.trim());
  if (v.image) fd.append('image', v.image);
  return fd;
}
