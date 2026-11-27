import { FormEvent, useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import type { Subscription } from 'types/office/root';
import { Field } from '../../ui/Layout';

interface Props { sub: Subscription; busy: boolean; onCancel: () => void; onDone: (password: string) => void }

/** Deleting a subscription needs the root password again. The dialog stays open on a wrong password. */
export default function DeleteSubscriptionDialog({ sub, busy, onCancel, onDone }: Props) {
  const [password, setPassword] = useState('');
  const submit = (e: FormEvent): void => { e.preventDefault(); if (password) onDone(password); };
  return (
    <Modal title="Delete subscription" className="max-w-sm" z={60} onClose={busy ? undefined : onCancel}>
      <form onSubmit={submit} className="space-y-3">
        <h3 className="font-bold text-white text-base">Delete “{sub.name}”?</h3>
        <p className="text-zinc-400 text-xs leading-relaxed">This cannot be undone. A subscription that restaurants still use cannot be deleted.</p>
        <Field label="Your root password" htmlFor="ds-pw">
          <input id="ds-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus />
        </Field>
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-danger flex-1" disabled={busy || !password}>{busy ? <Spinner /> : 'Delete'}</button>
        </div>
      </form>
    </Modal>
  );
}
