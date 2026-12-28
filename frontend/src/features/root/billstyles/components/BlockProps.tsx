import { BLOCK_LABELS, isRequired } from 'lib/billing/bill-blocks';
import type { Align, BillBlock, PrintOn } from 'types/core/bill-style';
import ImageProps from './props/ImageProps';
import { ColorField, Num, Pills } from './props/controls';
import { DividerProps, ItemsProps, SpacerProps, TotalsProps } from './props/TableTypes';
import { BusinessProps, OfferProps, QrProps, SocialProps, TokenProps } from './props/DetailTypes';
import { LogoProps, MetaProps, RestaurantProps, TextProps } from './props/TextTypes';

const PRINT: ReadonlyArray<{ value: PrintOn; label: string }> = [{ value: 'both', label: 'Screen & paper' }, { value: 'screen', label: 'Screen only' }, { value: 'thermal', label: 'Thermal paper only' }];
const ALIGN: ReadonlyArray<{ value: Align; label: string }> = [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }];

function TypeFields({ block, onChange }: { block: BillBlock; onChange: (b: BillBlock) => void }) {
  switch (block.type) {
    case 'logo': return <LogoProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'text': return <TextProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'restaurant': return <RestaurantProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'meta': return <MetaProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'items': return <ItemsProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'totals': return <TotalsProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'image': return <ImageProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'divider': return <DividerProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'spacer': return <SpacerProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'upi': return <QrProps block={block} hint="the UPI ID and payee name" set={p => onChange({ ...block, ...p })} />;
    case 'review': return <QrProps block={block} hint="the Google review link" set={p => onChange({ ...block, ...p })} />;
    case 'social': return <SocialProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'offer': return <OfferProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'business': return <BusinessProps block={block} set={p => onChange({ ...block, ...p })} />;
    case 'token': return <TokenProps block={block} set={p => onChange({ ...block, ...p })} />;
  }
}

/** The settings of the selected block: where it shows, how it sits in the bill, and what is specific to its type. */
export default function BlockProps({ block, onChange }: { block: BillBlock; onChange: (b: BillBlock) => void }) {
  const hasAlign = block.type !== 'spacer' && block.type !== 'divider';
  return (
    <div className="space-y-4">
      <h4 className="text-white text-sm font-semibold">{BLOCK_LABELS[block.type]}</h4>
      <TypeFields block={block} onChange={onChange} />
      <div className="border-t border-surface-border pt-4 space-y-3">
        {isRequired(block)
          ? <p className="text-zinc-500 text-xs">This block carries the figures, so it always shows on screen and on paper.</p>
          : <Pills label="Show on" options={PRINT} value={block.print} onChange={print => onChange({ ...block, print })} />}
        {hasAlign && <Pills label="Alignment" options={ALIGN} value={block.align} onChange={align => onChange({ ...block, align })} />}
        <Num label="Padding" value={block.pad} min={0} max={24} onChange={pad => onChange({ ...block, pad })} />
        <ColorField label="Background colour (screen)" value={block.bg} optional onChange={bg => onChange({ ...block, bg })} />
      </div>
    </div>
  );
}