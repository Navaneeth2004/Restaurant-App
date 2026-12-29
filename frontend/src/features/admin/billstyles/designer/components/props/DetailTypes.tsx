import type { BusinessBlock, OfferBlock, ReviewBlock, SocialBlock, TokenBlock, UpiBlock } from 'types/core/bill-style';
import { Check, Num } from './controls';

interface P<T> { block: T; set: (patch: Partial<T>) => void }

const Caption = ({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (v: string) => void }) => (
  <div>
    <label className="label" htmlFor={`bs-${label}`}>{label}</label>
    <input id={`bs-${label}`} className="input" maxLength={max} value={value} onChange={e => onChange(e.target.value)} />
  </div>
);

const Hint = ({ children }: { children: string }) => <p className="text-zinc-500 text-[11px] leading-snug">{children}</p>;

/** The payment QR and the review QR: drawn by the app from what the restaurant enters under Bill details (never an uploaded picture). */
export function QrProps({ block, set, hint }: P<UpiBlock | ReviewBlock> & { hint: string }) {
  return (
    <div className="space-y-3">
      <Hint>{`Prints a QR code made from ${hint} the restaurant enters under Settings → Bill details. Nothing prints if they have not entered it.`}</Hint>
      <Num label="QR size (80–220; 58 mm paper fits about 180)" value={block.size} min={80} max={220} onChange={size => set({ size })} />
      <Caption label="Text under the QR" value={block.caption} max={40} onChange={caption => set({ caption })} />
    </div>
  );
}

export function SocialProps({ block, set }: P<SocialBlock>) {
  return (
    <div className="space-y-3">
      <Hint>Prints the handles (Instagram, WhatsApp, website) the restaurant enters under Settings → Bill details.</Hint>
      <Caption label="Heading" value={block.caption} max={30} onChange={caption => set({ caption })} />
      <Num label="Text size" value={block.size} min={9} max={20} onChange={size => set({ size })} />
      <Check label="Bold" value={block.bold} onChange={bold => set({ bold })} />
    </div>
  );
}

export function OfferProps({ block, set }: P<OfferBlock>) {
  return (
    <div className="space-y-3">
      <Hint>Prints the next-visit offer (and "valid till" date) the restaurant enters under Settings → Bill details.</Hint>
      <Caption label="Title" value={block.title} max={30} onChange={title => set({ title })} />
      <Num label="Text size" value={block.size} min={9} max={20} onChange={size => set({ size })} />
      <Check label="Dashed coupon box" value={block.boxed} onChange={boxed => set({ boxed })} />
    </div>
  );
}

export function BusinessProps({ block, set }: P<BusinessBlock>) {
  return (
    <div className="space-y-3">
      <Hint>Prints the legal name, GSTIN and FSSAI number from the restaurant's settings.</Hint>
      <Num label="Text size" value={block.size} min={8} max={14} onChange={size => set({ size })} />
      <Check label="Legal name" value={block.showLegalName} onChange={showLegalName => set({ showLegalName })} />
      <Check label="GSTIN" value={block.showGstin} onChange={showGstin => set({ showGstin })} />
      <Check label="FSSAI number" value={block.showFssai} onChange={showFssai => set({ showFssai })} />
    </div>
  );
}

export function TokenProps({ block, set }: P<TokenBlock>) {
  return (
    <div className="space-y-3">
      <Hint>The parcel's number (P4, P5 ...), which the customer is given. A dine-in bill has none, so this block is left out of it.</Hint>
      <Caption label="Small label above" value={block.label} max={16} onChange={label => set({ label })} />
      <Num label="Size (24–96)" value={block.size} min={24} max={96} onChange={size => set({ size })} />
    </div>
  );
}
