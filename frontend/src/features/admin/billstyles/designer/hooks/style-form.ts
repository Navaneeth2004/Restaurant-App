import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import type { BillStyle, BillStyleSpec } from 'types/core/bill-style';
import type { BillStyleInput } from 'types/office/bill-styles';

/** The editable part of a bill style as form text. */
export interface StyleForm { name: string; description: string; spec: BillStyleSpec }

export const emptyStyleForm = (): StyleForm => ({ name: '', description: '', spec: DEFAULT_BILL_SPEC });

/** `copy` = start a new style from an existing one ("Copy of …"). */
export const toStyleForm = (s: BillStyle, copy = false): StyleForm =>
  ({ name: copy ? `Copy of ${s.name}` : s.name, description: s.description, spec: s.spec });

const HEX6 = /^#[0-9a-fA-F]{6}$/;
const MAX_BLOCKS = 30;

/** A problem with the design itself (the server checks the same rules again), or null. */
export function specProblem(spec: BillStyleSpec): string | null {
  const count = (type: string): number => spec.blocks.filter(b => b.type === type).length;
  if (spec.blocks.length < 1 || spec.blocks.length > MAX_BLOCKS) return `A bill needs 1 to ${MAX_BLOCKS} blocks.`;
  if (count('items') !== 1 || count('totals') !== 1) return 'A bill needs exactly one items block and one totals block.';
  if (spec.blocks.some(b => b.type === 'image' && !b.asset)) return 'A picture block has no picture yet: upload one or remove the block.';
  if (!Number.isInteger(spec.page.size) || spec.page.size < 10 || spec.page.size > 16) return 'The page text size must be from 10 to 16.';
  if (![spec.page.accent, spec.page.color, spec.page.bg].every(c => HEX6.test(c))) return 'Page colours must look like #f97316.';
  return null;
}

/** A problem with the form, or null (the server checks again). */
export function styleProblem(f: StyleForm): string | null {
  if (!f.name.trim()) return 'Give the style a name.';
  return specProblem(f.spec);
}

export const toStyleInput = (f: StyleForm): BillStyleInput => ({ name: f.name.trim(), description: f.description.trim(), spec: f.spec });
