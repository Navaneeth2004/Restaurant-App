import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-style';
import type { BillStyleSpec } from 'types/core/bill-style';
import type { BillStyleInput, RootBillStyle } from 'types/office/bill-styles';

/** The editable part of a bill style as form text. Price 0 = free for everyone. */
export interface StyleForm { name: string; description: string; price: string; published: boolean; spec: BillStyleSpec }

export const emptyStyleForm = (): StyleForm => ({ name: '', description: '', price: '0', published: true, spec: DEFAULT_BILL_SPEC });

/** `copy` = start a new style from an existing one ("Copy of …"). */
export const toStyleForm = (s: RootBillStyle, copy = false): StyleForm =>
  ({ name: copy ? `Copy of ${s.name}` : s.name, description: s.description, price: String(s.price), published: s.published, spec: s.spec });

const HEX6 = /^#[0-9a-fA-F]{6}$/;

/** A problem with the form, or null (the server checks again). */
export function styleProblem(f: StyleForm): string | null {
  if (!f.name.trim()) return 'Give the style a name.';
  const price = Number(f.price);
  if (f.price.trim() === '' || !Number.isInteger(price) || price < 0) return 'The price must be a whole number (0 = free).';
  if (!Number.isInteger(f.spec.size) || f.spec.size < 10 || f.spec.size > 16) return 'Text size must be from 10 to 16.';
  if (!HEX6.test(f.spec.accent)) return 'The accent colour must look like #f97316.';
  return null;
}

export const toStyleInput = (f: StyleForm): BillStyleInput =>
  ({ name: f.name.trim(), description: f.description.trim(), price: Number(f.price), published: f.published, spec: f.spec });
