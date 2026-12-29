import type { DividerBlock, ItemsBlock, SpacerBlock, TotalsBlock } from 'types/core/bill-style';
import { Check, ColorField, LabelInputs, Num, Pills } from './controls';

interface P<T> { block: T; set: (patch: Partial<T>) => void }

export function ItemsProps({ block, set }: P<ItemsBlock>) {
  return (
    <div className="space-y-3">
      <p className="text-zinc-500 text-xs">The figures always come from the app. Customer GSTIN details are always shown here.</p>
      <Pills label="Look" options={[{ value: 'plain', label: 'Plain' }, { value: 'dotted', label: 'Dotted' }, { value: 'striped', label: 'Striped' }, { value: 'boxed', label: 'Boxed' }]} value={block.look} onChange={look => set({ look })} />
      <Num label="Text size" value={block.size} min={9} max={16} onChange={size => set({ size })} />
      <Check label="Show item notes" value={block.showNotes} onChange={showNotes => set({ showNotes })} />
      <LabelInputs labels={block.labels} onChange={labels => set({ labels })} fields={[['item', 'Item column'], ['qty', 'Quantity column'], ['price', 'Price column'], ['total', 'Line total column']]} />
    </div>
  );
}

export function TotalsProps({ block, set }: P<TotalsBlock>) {
  return (
    <div className="space-y-3">
      <p className="text-zinc-500 text-xs">Subtotal, tax and total are always printed with the app's amounts.</p>
      <Pills label="Look" options={[{ value: 'boxed', label: 'Boxed total' }, { value: 'plain', label: 'Plain' }, { value: 'big', label: 'Big total' }]} value={block.look} onChange={look => set({ look })} />
      <Num label="Text size" value={block.size} min={9} max={24} onChange={size => set({ size })} />
      <LabelInputs labels={block.labels} onChange={labels => set({ labels })} fields={[['subtotal', 'Subtotal line'], ['tax', 'Tax line'], ['grand', 'Grand total line']]} />
    </div>
  );
}

export function DividerProps({ block, set }: P<DividerBlock>) {
  return (
    <div className="space-y-3">
      <Pills label="Line" options={[{ value: 'dashed', label: 'Dashed' }, { value: 'solid', label: 'Solid' }, { value: 'dotted', label: 'Dotted' }, { value: 'double', label: 'Double' }]} value={block.line} onChange={line => set({ line })} />
      <Num label="Thickness" value={block.thickness} min={1} max={4} onChange={thickness => set({ thickness })} />
      <ColorField label="Colour" value={block.color} optional onChange={color => set({ color })} />
    </div>
  );
}

export const SpacerProps = ({ block, set }: P<SpacerBlock>) => <Num label="Height" value={block.height} min={2} max={80} onChange={height => set({ height })} />;