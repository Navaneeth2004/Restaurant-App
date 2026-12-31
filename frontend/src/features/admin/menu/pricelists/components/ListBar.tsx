import { useState } from 'react';
import type { PriceList } from 'types/restaurant/pricelists';

interface Props {
  lists: ReadonlyArray<PriceList>; selected: number | null; busy: boolean;
  onSelect: (id: number) => void; onCreate: (name: string) => Promise<boolean>; onRename: (l: PriceList, name: string) => Promise<boolean>; onRemove: (l: PriceList) => void;
}

const pill = (on: boolean): string => `flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border ${on ? 'bg-brand-500 text-white border-brand-600' : 'border-surface-border text-zinc-400 hover:text-white'}`;

/** The price lists as tabs, a box to add one, and rename / delete for the chosen one. */
export default function ListBar({ lists, selected, busy, onSelect, onCreate, onRename, onRemove }: Props) {
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState('');
  const current = lists.find(l => l.id === selected) ?? null;
  const add = async (): Promise<void> => { if (await onCreate(name.trim())) setName(''); };
  return (
    <div className="mb-4">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {lists.map(l => <button key={l.id} type="button" className={pill(l.id === selected)} onClick={() => { onSelect(l.id); setRenaming(''); }}>{l.name}</button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <input aria-label="New price list name" className="input w-48" placeholder="New list, e.g. AC" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
        <button type="button" className="btn btn-sm" disabled={busy || !name.trim()} onClick={() => void add()}>Add list</button>
        {current && (
          <>
            <input aria-label="Rename this list" className="input w-40" placeholder={current.name} maxLength={40} value={renaming} onChange={e => setRenaming(e.target.value)} />
            <button type="button" className="btn btn-sm" disabled={busy || !renaming.trim()} onClick={() => { void onRename(current, renaming.trim()).then(ok => { if (ok) setRenaming(''); }); }}>Rename</button>
            <button type="button" className="btn btn-sm text-red-400" disabled={busy} onClick={() => onRemove(current)}>Delete list</button>
          </>
        )}
      </div>
    </div>
  );
}
