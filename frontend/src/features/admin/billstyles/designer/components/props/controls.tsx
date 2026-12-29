import ChoicePills from 'components/ui/base/ChoicePills';
import Toggle from 'components/ui/base/Toggle';

export type Opts<T extends string> = ReadonlyArray<{ value: T; label: string }>;
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const idOf = (label: string): string => `bs-${label}`.replace(/\W+/g, '-');

/** A short list of choices as pills, typed: only values from `options` come back. */
export function Pills<T extends string>({ label, options, value, onChange }: { label: string; options: Opts<T>; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="label">{label}</p>
      <ChoicePills label={label} options={options} value={value} onChange={(v) => { const hit = options.find(o => o.value === v); if (hit) onChange(hit.value); }} />
    </div>
  );
}

export function Num({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div>
      <label className="label" htmlFor={idOf(label)}>{label}</label>
      <input id={idOf(label)} className="input font-mono" type="number" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <div className="flex items-center gap-2.5"><Toggle enabled={value} label={label} onChange={() => onChange(!value)} /><span className="text-sm text-zinc-300">{label}</span></div>;
}

/** A colour picker with its code. `optional` adds "clear" (no colour = the block inherits). */
export function ColorField({ label, value, onChange, optional = false }: { label: string; value: string; onChange: (c: string) => void; optional?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor={idOf(label)}>{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`Pick: ${label}`} className="w-10 h-10 rounded-lg flex-shrink-0" value={HEX6.test(value) ? value : '#000000'} onChange={e => onChange(e.target.value)} />
        <input id={idOf(label)} className="input font-mono text-xs" maxLength={7} placeholder={optional ? 'none' : '#000000'} value={value} onChange={e => onChange(e.target.value)} />
        {optional && value !== '' && <button type="button" className="btn btn-sm flex-shrink-0" onClick={() => onChange('')}>Clear</button>}
      </div>
    </div>
  );
}

/** Wording fields (blank = the standard word). */
export function LabelInputs<K extends string>({ labels, fields, onChange }: { labels: Record<K, string>; fields: ReadonlyArray<readonly [K, string]>; onChange: (l: Record<K, string>) => void }) {
  return (
    <div>
      <p className="label">Wording (blank = standard)</p>
      <div className="grid grid-cols-2 gap-2">
        {fields.map(([key, name]) => (
          <input key={key} aria-label={name} placeholder={name} maxLength={16} className="input py-1.5 text-xs" value={labels[key]} onChange={e => onChange({ ...labels, [key]: e.target.value })} />
        ))}
      </div>
    </div>
  );
}