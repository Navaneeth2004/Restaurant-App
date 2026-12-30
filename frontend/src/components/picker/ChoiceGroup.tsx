import { formatMoney } from 'lib/format/money';

export interface Choice { id: number; name: string; price: number }
interface Props {
  title: string; hint?: string; choices: ReadonlyArray<Choice>; picked: ReadonlyArray<number>; sym: string;
  /** A radio button (one answer that cannot be cleared) or a check box. */
  radio: boolean;
  /** A portion shows its own price; an add-on shows what it adds. */
  portion?: boolean; onToggle: (id: number) => void;
}

/** One question of the picker: a portion, or one group of add-ons. */
export default function ChoiceGroup({ title, hint, choices, picked, sym, radio, portion, onToggle }: Props) {
  return (
    <fieldset className="space-y-2 min-w-0">
      <legend className="flex flex-wrap items-baseline gap-x-2 text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
        {title}{hint && <span className="normal-case tracking-normal font-normal text-zinc-500">{hint}</span>}
      </legend>
      <div className="grid grid-cols-1 gap-2">
        {choices.map(c => {
          const on = picked.includes(c.id);
          return (
            <label key={c.id} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm cursor-pointer min-h-[2.75rem] ${on ? 'border-brand-500 bg-brand-500/15 text-white' : 'border-surface-border bg-surface-raised text-zinc-300'}`}>
              <span className="flex items-center gap-2.5 min-w-0">
                <input type={radio ? 'radio' : 'checkbox'} name={title} checked={on} onChange={() => onToggle(c.id)} className="accent-brand-500" />
                <span className="break-words min-w-0">{c.name}</span>
              </span>
              <span className="font-mono text-xs text-brand-400 shrink-0">{portion ? formatMoney(c.price, sym) : c.price > 0 ? `+${formatMoney(c.price, sym)}` : 'free'}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
