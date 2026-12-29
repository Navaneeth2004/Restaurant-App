import { FONT_LABELS } from 'lib/billing/bill-doc';
import type { BillFont, BillPaper, BillStyleSpec } from 'types/core/bill-style';
import { ColorField, Num, Pills } from './props/controls';
import type { Opts } from './props/controls';

const PAPER: Opts<BillPaper> = [{ value: '58mm', label: '58 mm' }, { value: '80mm', label: '80 mm' }];
const FONT: Opts<BillFont> = [
  { value: 'mono', label: FONT_LABELS.mono }, { value: 'sans', label: FONT_LABELS.sans }, { value: 'serif', label: FONT_LABELS.serif }, { value: 'rounded', label: FONT_LABELS.rounded },
  { value: 'condensed', label: FONT_LABELS.condensed }, { value: 'elegant', label: FONT_LABELS.elegant }, { value: 'display', label: FONT_LABELS.display }, { value: 'hand', label: FONT_LABELS.hand },
  { value: 'plex-mono', label: FONT_LABELS['plex-mono'] }, { value: 'roboto-condensed', label: FONT_LABELS['roboto-condensed'] }, { value: 'noto-sans', label: FONT_LABELS['noto-sans'] },
  { value: 'noto-serif', label: FONT_LABELS['noto-serif'] }, { value: 'oswald', label: FONT_LABELS.oswald }, { value: 'montserrat', label: FONT_LABELS.montserrat },
  { value: 'bitter', label: FONT_LABELS.bitter },
];

/** Settings of the whole bill: thermal paper width, base lettering and colours. */
export default function PageProps({ spec, onChange }: { spec: BillStyleSpec; onChange: (s: BillStyleSpec) => void }) {
  const { page } = spec;
  const setPage = (patch: Partial<typeof page>): void => onChange({ ...spec, page: { ...page, ...patch } });
  return (
    <div className="space-y-3">
      <h4 className="text-white text-sm font-semibold">Whole bill</h4>
      <Pills label="Thermal paper width" options={PAPER} value={spec.paper} onChange={paper => onChange({ ...spec, paper })} />
      <Pills label="Lettering" options={FONT} value={page.font} onChange={font => setPage({ font })} />
      <p className="text-zinc-600 text-[11px] leading-snug -mt-1">The "Pro" fonts come with the app, so they look the same on every till.</p>
      <Num label="Base text size (10–16)" value={page.size} min={10} max={16} onChange={size => setPage({ size })} />
      <ColorField label="Text colour" value={page.color} onChange={color => setPage({ color })} />
      <ColorField label="Paper colour (screen)" value={page.bg} onChange={bg => setPage({ bg })} />
      <ColorField label="Accent colour" value={page.accent} onChange={accent => setPage({ accent })} />
      <p className="text-zinc-600 text-[11px] leading-snug">Thermal printers print black and white in one size. Use "Show on" in each block to keep colourful art on screen only.</p>
    </div>
  );
}