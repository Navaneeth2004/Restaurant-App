import { useState } from 'react';
import { createAddonGroup, deleteAddonGroup, updateAddonGroup } from 'api/restaurant/catalog.api';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Modal from 'components/ui/base/Modal';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { useToastAction } from 'hooks/async/useToastAction';
import { useSettings } from 'state/settings/useSettings';
import type { AddonGroup } from 'types/restaurant/catalog';
import AddonGroupForm from './AddonGroupForm';

interface Props { groups: ReadonlyArray<AddonGroup>; onChanged: () => void; onClose: () => void }
type Editing = { group?: AddonGroup } | null;

/** Make and change add-on groups (Extras, Spice level ...). Which items offer a group is set on each item. */
export default function AddonGroupsModal({ groups, onChanged, onClose }: Props) {
  const sym = useSettings().currency_symbol || '₹';
  const [editing, setEditing] = useState<Editing>(null);
  const { busy, run } = useToastAction();
  const confirm = useConfirmAction();

  const save = (input: Parameters<typeof createAddonGroup>[0]): void => {
    const group = editing?.group;
    void run(() => (group ? updateAddonGroup(group.id, input) : createAddonGroup(input)), { success: 'Saved', failure: 'Could not save the group' })
      .then(ok => { if (ok) { setEditing(null); onChanged(); } });
  };
  const ask = (g: AddonGroup): void => confirm.ask({
    title: 'Delete add-on group', message: `Delete "${g.name}"? Items stop offering it. Bills already made keep their add-ons.`, confirmLabel: 'Delete', danger: true,
    action: async () => { await deleteAddonGroup(g.id); onChanged(); },
  });
  return (
    <Modal title="Add-ons" className="max-w-lg" onClose={onClose} showClose>
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
      <h3 className="font-bold text-white text-base mb-1">Add-ons</h3>
      {editing ? <AddonGroupForm group={editing.group} sym={sym} busy={busy} onSave={save} onCancel={() => setEditing(null)} /> : (
        <>
          <p className="text-zinc-500 text-xs mb-3">Extras that cost more, or choices like spice level. Make a group here, then tick it on each item that offers it.</p>
          {groups.length === 0 && <p className="text-zinc-600 text-xs mb-3">No add-on groups yet.</p>}
          <ul className="divide-y divide-surface-border/50 mb-3">
            {groups.map(g => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="text-white text-sm font-medium truncate">{g.name}</p>
                  <p className="text-zinc-500 text-[11px] truncate">{g.addons.map(a => a.name).join(', ') || 'No choices'}{g.required ? ' · required' : ''}{g.multiple ? '' : ' · one only'}</p></div>
                <div className="flex gap-1.5 flex-shrink-0">
                  <button type="button" className="btn btn-sm text-xs" onClick={() => setEditing({ group: g })}>Edit</button>
                  <button type="button" className="btn btn-sm text-xs" onClick={() => ask(g)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-brand w-full" onClick={() => setEditing({})}>+ New group</button>
        </>
      )}
    </Modal>
  );
}
