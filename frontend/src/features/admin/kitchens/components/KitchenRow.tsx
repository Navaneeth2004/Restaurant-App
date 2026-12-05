import { useState } from 'react';
import Icon from 'components/ui/base/Icon';
import type { Kitchen } from 'types/restaurant/kitchens';

interface Props {
  kitchen: Kitchen; busy: boolean; blocker: string | null;
  onRename: (id: number, name: string) => Promise<boolean>; onMakeMain: (k: Kitchen) => void; onDelete: (k: Kitchen) => void;
}

export default function KitchenRow({ kitchen, busy, blocker, onRename, onMakeMain, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(kitchen.name);
  const save = async (): Promise<void> => { if (value.trim() && await onRename(kitchen.id, value.trim())) setEditing(false); };
  const icon = 'w-7 h-7 rounded-lg flex items-center justify-center transition-colors';

  return (
    <div className="rounded-xl border border-surface-border bg-surface-card px-4 py-3 flex items-center gap-3">
      {editing ? (
        <>
          <input aria-label="Kitchen name" className="input flex-1 py-1.5 text-sm" value={value} maxLength={40} autoFocus onChange={e => setValue(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void save(); if (e.key === 'Escape') setEditing(false); }} />
          <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={() => { void save(); }}>Save</button>
          <button type="button" className="btn btn-sm" onClick={() => setEditing(false)}>Cancel</button>
        </>
      ) : (
        <>
          <span className="flex-1 min-w-0 text-white text-sm font-medium truncate">{kitchen.name}</span>
          {kitchen.is_main === 1
            ? <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-brand-500/15 text-brand-400 border border-brand-500/25">Main</span>
            : <button type="button" className="btn btn-sm" disabled={busy} onClick={() => onMakeMain(kitchen)}>Make main</button>}
          <button type="button" aria-label={`Rename ${kitchen.name}`} className={`${icon} text-zinc-500 hover:text-white hover:bg-surface-raised`} onClick={() => { setValue(kitchen.name); setEditing(true); }}><Icon name="edit" className="w-3.5 h-3.5" /></button>
          <button type="button" aria-label={`Delete ${kitchen.name}`} title={blocker ?? 'Delete kitchen'} disabled={blocker !== null} onClick={() => onDelete(kitchen)}
            className={`${icon} ${blocker === null ? 'text-red-500/50 hover:text-red-400 hover:bg-red-500/10' : 'text-zinc-700 cursor-not-allowed'}`}><Icon name="trash" className="w-3.5 h-3.5" /></button>
        </>
      )}
    </div>
  );
}
