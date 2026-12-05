import ChoicePills from 'components/ui/base/ChoicePills';
import Toggle from 'components/ui/base/Toggle';
import type { BillAlign, BillDivider, BillFont, BillHeader, BillLabels, BillPaper, BillStyleSpec } from 'types/core/bill-style';
import { Field } from '../../ui/Layout';

type Opts<T extends string> = ReadonlyArray<{ value: T; label: string }>;
const PAPER: Opts<BillPaper> = [{ value: '58mm', label: '58 mm' }, { value: '80mm', label: '80 mm' }];
const FONT: Opts<BillFont> = [{ value: 'mono', label: 'Typewriter' }, { value: 'sans', label: 'Clean' }, { value: 'serif', label: 'Classic' }];
const ALIGN: Opts<BillAlign> = [{ value: 'center', label: 'Centred' }, { value: 'left', label: 'Left' }];
const DIVIDER: Opts<BillDivider> = [{ value: 'dashed', label: 'Dashed' }, { value: 'solid', label: 'Solid' }, { value: 'dotted', label: 'Dotted' }, { value: 'none', label: 'None' }];
const HEADER: Opts<BillHeader> = [{ value: 'band', label: 'Colour band' }, { value: 'plain', label: 'Plain' }];
const LABELS: ReadonlyArray<readonly [keyof BillLabels, string]> = [
  ['item', 'Item column'], ['qty', 'Quantity column'], ['price', 'Price column'], ['total', 'Line total column'],
  ['subtotal', 'Subtotal line'], ['tax', 'Tax line'], ['grand', 'Grand total line'],
];

function pick<T extends string>(options: Opts<T>, value: string, apply: (v: T) => void): void {
  const hit = options.find(o => o.value === value);
  if (hit) apply(hit.value);
}

/** The look of a bill style. Only choices from fixed lists: a style is never code. Blank wording means the standard words. */
export default function SpecFields({ spec, onChange }: { spec: BillStyleSpec; onChange: (spec: BillStyleSpec) => void }) {
  const set = (patch: Partial<BillStyleSpec>): void => onChange({ ...spec, ...patch });
  return (
    <div className="space-y-3">
      <Field label="Paper"><ChoicePills label="Paper" options={PAPER} value={spec.paper} onChange={v => pick(PAPER, v, paper => set({ paper }))} /></Field>
      <Field label="Lettering"><ChoicePills label="Lettering" options={FONT} value={spec.font} onChange={v => pick(FONT, v, font => set({ font }))} /></Field>
      <Field label="Header text"><ChoicePills label="Header text" options={ALIGN} value={spec.align} onChange={v => pick(ALIGN, v, align => set({ align }))} /></Field>
      <Field label="Dividers"><ChoicePills label="Dividers" options={DIVIDER} value={spec.divider} onChange={v => pick(DIVIDER, v, divider => set({ divider }))} /></Field>
      <Field label="Header look" hint="On paper the header is always black on white."><ChoicePills label="Header look" options={HEADER} value={spec.header} onChange={v => pick(HEADER, v, header => set({ header }))} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Text size (10–16)" htmlFor="bs-size"><input id="bs-size" className="input font-mono" type="number" min={10} max={16} value={spec.size} onChange={e => set({ size: Number(e.target.value) })} /></Field>
        <Field label="Accent colour" htmlFor="bs-accent" hint="On-screen only">
          <div className="flex items-center gap-2">
            <input type="color" aria-label="Pick the accent colour" className="w-10 h-10 rounded-lg flex-shrink-0" value={/^#[0-9a-fA-F]{6}$/.test(spec.accent) ? spec.accent : '#f97316'} onChange={e => set({ accent: e.target.value })} />
            <input id="bs-accent" className="input font-mono text-xs" maxLength={7} value={spec.accent} onChange={e => set({ accent: e.target.value })} />
          </div>
        </Field>
      </div>
      <div className="flex items-center gap-2.5"><Toggle enabled={spec.logo} label="Show the logo" onChange={() => set({ logo: !spec.logo })} /><span className="text-sm text-zinc-300">Show the restaurant logo</span></div>
      <div>
        <p className="label">Wording (blank = standard)</p>
        <div className="grid grid-cols-2 gap-2">
          {LABELS.map(([key, label]) => (
            <input key={key} aria-label={label} placeholder={label} maxLength={16} className="input py-1.5 text-xs" value={spec.labels[key]} onChange={e => set({ labels: { ...spec.labels, [key]: e.target.value } })} />
          ))}
        </div>
        <p className="text-zinc-600 text-[10px] mt-1">Amounts, tax, GSTIN and invoice number are always printed by the app. A style cannot remove or change them.</p>
      </div>
    </div>
  );
}
