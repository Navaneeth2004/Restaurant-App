interface Option { value: string; label: string }
interface Props {
  options: ReadonlyArray<Option>; value: string; onChange: (value: string) => void; label: string;
  /** One horizontal line that scrolls sideways instead of wrapping (long lists on a phone). */
  scroll?: boolean;
}

/** A short list of choices as pills (replaces native <select> boxes). Wraps on small screens unless `scroll` is set. */
export default function ChoicePills({ options, value, onChange, label, scroll = false }: Props) {
  const shape = scroll ? 'flex w-full sm:inline-flex sm:w-auto flex-nowrap overflow-x-auto no-scrollbar' : 'inline-flex flex-wrap';
  return (
    <div role="radiogroup" aria-label={label} className={`${shape} items-center gap-1 bg-surface-raised border border-surface-border rounded-lg p-0.5 max-w-full`}>
      {options.map(o => (
        <button key={o.label} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`flex-shrink-0 px-3 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${value === o.value ? 'bg-brand-500 text-white shadow-sm' : 'text-zinc-400 hover:text-white'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
