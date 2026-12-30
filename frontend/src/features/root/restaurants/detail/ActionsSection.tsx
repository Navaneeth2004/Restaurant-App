import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import type { RestaurantDetail } from 'types/office/root';
import { Section } from '../../ui/Layout';
import type { useRestaurantDetail } from '../hooks/useRestaurantDetail';
import RestoreFromCopy from './backup/RestoreFromCopy';
import { DeleteDialog, PasswordDialog, SuspendDialog } from './ActionDialogs';

type Actions = ReturnType<typeof useRestaurantDetail>;
type Dialog = 'suspend' | 'password' | 'delete' | 'restore' | null;

const BTN = 'btn btn-sm w-full justify-center';

/** Everyday actions in an even grid (one column on a phone); the permanent one sits apart below. */
export default function ActionsSection({ d, a, onDeleted }: { d: RestaurantDetail; a: Actions; onDeleted: () => void }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const { ask, dialog: confirm } = useConfirmAction();
  const close = (): void => setDialog(null);
  const closed = d.status === 'closed';

  return (
    <Section title="Actions">
      {d.status === 'pending' && <p className="text-amber-400 text-xs mb-3">The owner has not verified the email yet, so this restaurant cannot be used. If they cannot get the code, verify them by hand after checking who they are.</p>}
      {closed && <p className="text-amber-400 text-xs mb-3">The owner closed this account. The data is kept until you purge it: nothing is deleted automatically. Reopen it to give the owner their restaurant back.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {d.status === 'active' && <button type="button" className={`${BTN} btn-danger`} onClick={() => setDialog('suspend')}>Suspend</button>}
        {d.status === 'suspended' && <button type="button" className={`${BTN} btn-success`} disabled={a.busy} onClick={() => void a.activate()}>Activate</button>}
        {closed && <button type="button" className={`${BTN} btn-success`} disabled={a.busy} onClick={() => void a.activate()}>Reopen account</button>}
        {d.status === 'pending' && <button type="button" className={`${BTN} btn-brand`} disabled={a.busy} onClick={() => ask({ title: 'Verify this owner by hand?', message: `${d.owner?.email ?? 'The owner'} will be marked as verified and the restaurant opens, without the emailed code.`, confirmLabel: 'Verify owner', action: async () => { await a.verifyOwner(); } })}>Verify owner manually</button>}
        <button type="button" className={BTN} disabled={a.busy} onClick={() => ask({ title: 'Revoke all devices?', message: 'Every device of this restaurant is disconnected. They must link again.', confirmLabel: 'Revoke all', danger: true, action: async () => { await a.revokeAll(); } })}>Revoke all devices</button>
        <button type="button" className={BTN} onClick={() => setDialog('password')}>Reset owner password</button>
        {!closed && <button type="button" className={BTN} onClick={() => setDialog('restore')}>Restore from server copy…</button>}
      </div>
      <div className="mt-4 pt-4 border-t border-surface-border flex flex-col sm:flex-row sm:items-center gap-2">
        <p className="text-zinc-500 text-xs flex-1">{closed ? 'Permanent: removes the data of this closed account.' : 'Permanent: removes the restaurant, its data and photos.'}</p>
        <button type="button" className="btn btn-sm btn-danger w-full sm:w-auto justify-center" onClick={() => setDialog('delete')}>{closed ? 'Purge data…' : 'Delete restaurant…'}</button>
      </div>
      {confirm && <ConfirmDialog {...confirm} />}
      {dialog === 'suspend' && <SuspendDialog onCancel={close} onDone={r => { close(); void a.suspend(r); }} />}
      {dialog === 'password' && <PasswordDialog onCancel={close} onDone={pw => { close(); void a.resetPassword(pw); }} />}
      {dialog === 'restore' && <RestoreFromCopy id={d.id} name={d.name} busy={a.busy} onCancel={close} onRestore={c => { close(); void a.restoreCopy(c); }} />}
      {dialog === 'delete' && <DeleteDialog name={d.name} onCancel={close} onDone={async (n, pw) => { close(); if (await a.remove(n, pw)) onDeleted(); }} />}
    </Section>
  );
}
