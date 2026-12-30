import { useState } from 'react';
import Toggle from 'components/ui/base/Toggle';
import type { AddonGroup, AddonGroupInput } from 'types/restaurant/catalog';

interface Row { id?: number; name: string; price: string; available: boolean }
interface Props { group?: AddonGroup; sym: string; busy: boolean; onSave: (input: AddonGroupInput) => void; onCancel: () => void }

/** One add-on group (Extras, Spice level ...): its rule (must one be chosen, may several) and its choices with prices. */
export default function AddonGroupForm({ group, sym, busy, onSave, onCancel }: Props) {
  const [name, setName] = useState(group?.name ?? '');
  const [required, setRequired] = useState(!!group?.required);
  const [multiple, setMultiple] = useState(group ? !!group.multiple : true);
  const [rows, setRows] = useState<Row[]>((group?.addons ?? []).map(a => ({ id: a.id, name: a.name, price: String(a.price), available: !!a.available })));
  const [problem, setProblem] = useState<string | null>(null);
  const edit = (i: number, patch: Partial<Row>): void => { setRows(rs => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r))); setProblem(null); };

  const submit = (): void => {
    if (!name.trim()) { setProblem('The group needs a name (for example Extras).'); return; }
    if (rows.some(r => !r.name.trim())) { setProblem('Every choice needs a name.'); return; }
    if (rows.some(r => r.price.trim() !== '' && !(Number(r.price) >= 0))) { setProblem('Prices must be 0 or more.'); return; }
    if (required && rows.length === 0) { setProblem('A required group needs at least one choice.'); return; }
    onSave({ name: name.trim(), required, multiple, addons: rows.map(r => ({ id: r.id, name: r.name.trim(), price: Number(r.price || 0), available: r.available })) });
  };
  return (
    <form onSubmit={e => { e.preventDefault(); submit(); }} className="space-y-3">
      <div><label className="label" htmlFor="ag-name">Group name</label><input id="ag-name" className="input" maxLength={40} placeholder="Extras" value={name} onChange={e => { setName(e.target.value); setProblem(null); }} autoFocus /></div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <div className="flex items-center gap-2"><Toggle enabled={required} label="One must be chosen" onChange={() => setRequired(!required)} /><span className="text-xs text-zinc-300">One must be chosen</span></div>
        <div className="flex items-center gap-2"><Toggle enabled={multiple} label="More than one allowed" onChange={() => setMultiple(!multiple)} /><span className="text-xs text-zinc-300">More than one allowed</span></div>
      </div>
      <div className="space-y-1.5">
        {rows.map((r, i) => (
          <div key={r.id ?? `new-${i}`} className="grid grid-cols-[1fr_5.5rem_auto_auto] gap-1.5 items-center">
            <input aria-label={`Choice ${i + 1} name`} className="input" maxLength={40} placeholder="Egg" value={r.name} onChange={e => edit(i, { name: e.target.value })} />
            <input aria-label={`Choice ${i + 1} price`} className="input" type="number" min="0" step="0.01" placeholder={`${sym} 0`} value={r.price} onChange={e => edit(i, { price: e.target.value })} />
            <Toggle enabled={r.available} label={`${r.name || 'Choice'} available`} onChange={() => edit(i, { available: !r.available })} />
            <button type="button" className="btn btn-sm text-xs" aria-label={`Remove ${r.name || 'choice'}`} onClick={() => setRows(rs => rs.filter((_, idx) => idx !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="btn btn-sm text-xs" onClick={() => setRows(rs => [...rs, { name: '', price: '', available: true }])}>+ Choice</button>
      </div>
      {problem && <p role="alert" className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={onCancel} disabled={busy}>Back</button>
        <button type="submit" className="btn btn-brand flex-1" disabled={busy}>Save group</button>
      </div>
    </form>
  );
}
