import { reorderList } from 'hooks/sortable/reorder';
import type { Align, BillBlock, BillStyleSpec, BlockType, PrintOn } from 'types/core/bill-style';

export const BLOCK_LABELS: Record<BlockType, string> = {
  logo: 'Logo', text: 'Text', restaurant: 'Name & address', meta: 'Order details', items: 'Items table',
  totals: 'Totals', image: 'Picture', divider: 'Divider line', spacer: 'Space',
  upi: 'Payment QR (UPI)', review: 'Review QR', social: 'Social handles', offer: 'Next-visit offer', business: 'Business details', token: 'Big token',
};

const newId = (): string => Math.random().toString(36).slice(2, 10).padEnd(3, '0');

/** Every bill keeps exactly one items block and one totals block: they carry the figures. */
export const isRequired = (b: BillBlock): boolean => b.type === 'items' || b.type === 'totals';

export function newBlock<T extends BlockType>(type: T): Extract<BillBlock, { type: T }>;
export function newBlock(type: BlockType): BillBlock {
  const c = { id: newId(), print: 'both' as PrintOn, align: 'left' as Align, pad: 4, bg: '' };
  switch (type) {
    case 'logo': return { ...c, type, align: 'center', size: 64 };
    case 'text': return { ...c, type, text: 'Thank you, visit again!', size: 12, bold: false, italic: false, caps: false, color: '' };
    case 'restaurant': return { ...c, type, align: 'center', nameSize: 18, showAddress: true, showPhone: true, color: '' };
    case 'meta': return { ...c, type, align: 'center', layout: 'row', size: 11, showTable: true, showDate: true, showTime: true, showInvoice: false, showCustomer: false };
    case 'items': return { ...c, type, look: 'plain', size: 13, showNotes: true, labels: { item: 'Item', qty: 'Qty', price: 'Price', total: 'Total' } };
    case 'totals': return { ...c, type, look: 'boxed', size: 13, labels: { subtotal: 'Subtotal', tax: 'GST', grand: 'Total' } };
    case 'image': return { ...c, type, align: 'center', asset: '', width: 100, radius: 0 };
    case 'divider': return { ...c, type, line: 'dashed', thickness: 1, color: '' };
    case 'spacer': return { ...c, type, height: 12 };
    case 'upi': return { ...c, type, align: 'center', size: 140, caption: 'Scan to pay' };
    case 'review': return { ...c, type, align: 'center', size: 140, caption: 'Rate us on Google' };
    case 'social': return { ...c, type, align: 'center', size: 12, bold: true, caption: 'Follow us' };
    case 'offer': return { ...c, type, align: 'center', size: 12, title: 'Next visit offer', boxed: true };
    case 'business': return { ...c, type, align: 'center', size: 11, showGstin: true, showLegalName: true, showFssai: true };
    case 'token': return { ...c, type, align: 'center', size: 48, label: 'TOKEN' };
  }
}

const withBlocks = (spec: BillStyleSpec, blocks: BillBlock[]): BillStyleSpec => ({ ...spec, blocks });

export const addBlock = (spec: BillStyleSpec, type: BlockType): BillStyleSpec => withBlocks(spec, [...spec.blocks, newBlock(type)]);
export const replaceBlock = (spec: BillStyleSpec, block: BillBlock): BillStyleSpec => withBlocks(spec, spec.blocks.map(b => (b.id === block.id ? block : b)));
export const removeBlock = (spec: BillStyleSpec, id: string): BillStyleSpec => withBlocks(spec, spec.blocks.filter(b => b.id !== id || isRequired(b)));
export function duplicateBlock(spec: BillStyleSpec, id: string): BillStyleSpec {
  const at = spec.blocks.findIndex(b => b.id === id);
  if (at === -1 || isRequired(spec.blocks[at])) return spec;
  const copy: BillBlock = { ...spec.blocks[at], id: newId() };
  return withBlocks(spec, [...spec.blocks.slice(0, at + 1), copy, ...spec.blocks.slice(at + 1)]);
}
export function moveBlock(spec: BillStyleSpec, from: string, to: string): BillStyleSpec {
  const next = reorderList(spec.blocks, from, to, b => b.id);
  return next ? withBlocks(spec, next) : spec;
}

/** The standard bill as a design: the starting point of a new style. */
export const DEFAULT_BILL_SPEC: BillStyleSpec = {
  v: 2, paper: '58mm',
  page: { font: 'mono', size: 12, color: '#111827', bg: '#ffffff', accent: '#f97316' },
  blocks: [
    { ...newBlock('logo'), id: 'logo0001' }, { ...newBlock('restaurant'), id: 'name0001' }, { ...newBlock('meta'), id: 'meta0001' },
    { ...newBlock('divider'), id: 'rule0001' }, { ...newBlock('items'), id: 'items001' }, { ...newBlock('totals'), id: 'total001' },
    { ...newBlock('divider'), id: 'rule0002' }, { ...newBlock('text'), id: 'text0001', text: '{{footer}}', align: 'center', size: 11 },
  ],
};