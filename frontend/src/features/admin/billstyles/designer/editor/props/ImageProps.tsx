import { useRef } from 'react';
import { uploadBillAsset } from 'api/restaurant/billstyles.api';
import Spinner from 'components/ui/feedback/Spinner';
import { API_ORIGIN } from 'config/env';
import { useToastAction } from 'hooks/async/useToastAction';
import type { ImageBlock } from 'types/core/bill-style';
import { Num } from './controls';

/** A picture block: upload artwork exported from Canva or Figma as PNG, JPG, WebP or GIF (SVG and PDF are not accepted). */
export default function ImageProps({ block, set }: { block: ImageBlock; set: (patch: Partial<ImageBlock>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, run } = useToastAction();
  const pick = (file: File | undefined): void => {
    if (input.current) input.current.value = '';
    if (file) void run(async () => { set({ asset: (await uploadBillAsset(file)).id }); }, { failure: 'Could not upload the picture' });
  };
  return (
    <div className="space-y-3">
      {block.asset && <img src={`${API_ORIGIN}/api/bill-assets/${block.asset}`} alt="" className="max-h-24 rounded-lg border border-surface-border bg-white" />}
      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? <><Spinner />Uploading…</> : block.asset ? 'Replace picture' : 'Upload picture'}</button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Picture file" className="hidden" onChange={e => pick(e.target.files?.[0])} />
      <p className="text-zinc-500 text-[11px] leading-snug">Export your Canva or Figma design as PNG (or JPG/WebP), up to 4 MB. It is shrunk to 1200 px wide. Thermal paper prints black and white: use a black-and-white picture, or set this block to "Screen only".</p>
      <Num label="Width (% of the bill)" value={block.width} min={10} max={100} onChange={width => set({ width })} />
      <Num label="Rounded corners" value={block.radius} min={0} max={32} onChange={radius => set({ radius })} />
    </div>
  );
}