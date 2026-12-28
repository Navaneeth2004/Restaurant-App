import { BLOCK_LABELS } from 'lib/billing/bill-blocks';
import type { BillBlock, BillStyleSpec } from 'types/core/bill-style';

const MIN_SIZE = 11;
/** A 58 mm roll prints about 48 mm, roughly 180 px wide. */
const MAX_QR_58 = 180;

const sizeOf = (b: BillBlock): number | null => {
  switch (b.type) {
    case 'text': case 'meta': case 'items': case 'totals': case 'social': case 'offer': case 'business': return b.size;
    case 'restaurant': return b.nameSize;
    default: return null;
  }
};

/** Things that print badly on a thermal roll (black ink only, about 203 dpi). Advice for the designer, never a blocker. */
export function thermalTips(spec: BillStyleSpec): string[] {
  const tips: string[] = [];
  spec.blocks.forEach(b => {
    if (b.print === 'screen') return;
    const size = sizeOf(b);
    if (size !== null && size < MIN_SIZE) tips.push(`${BLOCK_LABELS[b.type]}: text under ${MIN_SIZE}px can print faint on thermal paper.`);
    if ((b.type === 'upi' || b.type === 'review') && spec.paper === '58mm' && b.size > MAX_QR_58) tips.push(`${BLOCK_LABELS[b.type]}: wider than a 58 mm roll prints (about ${MAX_QR_58} px), so its edges would be cut off.`);
    if (b.type === 'image') tips.push('Picture: it prints as black dots. A simple black-and-white picture works best; use "Screen only" for colourful art.');
  });
  if (spec.page.size < MIN_SIZE) tips.push(`Whole bill: base text under ${MIN_SIZE}px can print faint on thermal paper.`);
  return tips;
}
