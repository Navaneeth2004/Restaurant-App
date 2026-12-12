import { MERGE_FIELDS } from 'lib/billing/bill-doc';
import type { LogoBlock, MetaBlock, RestaurantBlock, TextBlock } from 'types/core/bill-style';
import { Check, ColorField, Num, Pills } from './controls';

interface P<T> { block: T; set: (patch: Partial<T>) => void }

export const LogoProps = ({ block, set }: P<LogoBlock>) => <Num label="Logo size" value={block.size} min={24} max={160} onChange={size => set({ size })} />;

export function TextProps({ block, set }: P<TextBlock>) {
  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="bs-text">Text</label>
        <textarea id="bs-text" className="input resize-none" rows={3} maxLength={300} value={block.text} onChange={e => set({ text: e.target.value })} />
        <p className="text-zinc-600 text-[10px] mt-1">Insert: {MERGE_FIELDS.map(f => `{{${f}}}`).join(' ')}</p>
      </div>
      <Num label="Text size" value={block.size} min={8} max={40} onChange={size => set({ size })} />
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Check label="Bold" value={block.bold} onChange={bold => set({ bold })} />
        <Check label="Italic" value={block.italic} onChange={italic => set({ italic })} />
        <Check label="Capitals" value={block.caps} onChange={caps => set({ caps })} />
      </div>
      <ColorField label="Text colour" value={block.color} optional onChange={color => set({ color })} />
    </div>
  );
}

export function RestaurantProps({ block, set }: P<RestaurantBlock>) {
  return (
    <div className="space-y-3">
      <Num label="Name size" value={block.nameSize} min={12} max={36} onChange={nameSize => set({ nameSize })} />
      <Check label="Show the address" value={block.showAddress} onChange={showAddress => set({ showAddress })} />
      <Check label="Show the phone" value={block.showPhone} onChange={showPhone => set({ showPhone })} />
      <ColorField label="Text colour" value={block.color} optional onChange={color => set({ color })} />
    </div>
  );
}

export function MetaProps({ block, set }: P<MetaBlock>) {
  return (
    <div className="space-y-3">
      <Pills label="Layout" options={[{ value: 'row', label: 'One line' }, { value: 'stack', label: 'One per line' }]} value={block.layout} onChange={layout => set({ layout })} />
      <Num label="Text size" value={block.size} min={9} max={16} onChange={size => set({ size })} />
      <Check label="Table" value={block.showTable} onChange={showTable => set({ showTable })} />
      <Check label="Date" value={block.showDate} onChange={showDate => set({ showDate })} />
      <Check label="Time" value={block.showTime} onChange={showTime => set({ showTime })} />
      <Check label="Invoice number" value={block.showInvoice} onChange={showInvoice => set({ showInvoice })} />
      <Check label="Customer name and phone" value={block.showCustomer} onChange={showCustomer => set({ showCustomer })} />
    </div>
  );
}