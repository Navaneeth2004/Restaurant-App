import { FormEvent, useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import { Field } from './Layout';

interface Props { busy: boolean; error: string; onSubmit: (password: string) => void; onCancel: () => void }

/** "Type your root password to continue": shown when a dangerous action was refused. The dialog stays open on a wrong password. */
export default function RootPasswordDialog({ busy, error, onSubmit, onCancel }: Props) {
  const [password, setPassword] = useState('');
  const submit = (e: FormEvent): void => { e.preventDefault(); if (password) onSubmit(password); };
  return (
    <Modal title="Confirm with your root password" className="max-w-sm" z={80} onClose={busy ? undefined : onCancel}>
      <form onSubmit={submit} className="space-y-3">
        <h3 className="font-bold text-white text-base">Confirm with your root password</h3>
        <p className="text-zinc-400 text-xs leading-relaxed">This action changes what a restaurant can do. After you confirm, similar actions need no password for 5 minutes.</p>
        <Field label="Your root password" htmlFor="rc-pw">
          <input id="rc-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus />
        </Field>
        {error && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy || !password}>{busy ? <Spinner /> : 'Confirm'}</button>
        </div>
      </form>
    </Modal>
  );
}
