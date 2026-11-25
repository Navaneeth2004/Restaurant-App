import { FormEvent, useState } from 'react';
import ChoicePills from 'components/ui/base/ChoicePills';
import Modal from 'components/ui/base/Modal';
import Toggle from 'components/ui/base/Toggle';
import Spinner from 'components/ui/feedback/Spinner';
import type { NotificationKind } from 'types/core/notifications';
import type { NewNotification } from 'types/office/notifications';
import { Field } from '../../ui/Layout';
import { AudienceType, ComposeForm, composeProblem, EMPTY_COMPOSE, MAX_OPTIONS, MIN_OPTIONS, toInput } from '../hooks/compose-form';
import AudiencePicker from './AudiencePicker';

const KINDS = [{ value: 'update', label: 'Update' }, { value: 'message', label: 'Message' }, { value: 'poll', label: 'Poll' }];
interface Props { busy: boolean; onSend: (input: NewNotification) => void; onClose: () => void }

/** Write an update, a message or a poll. Restaurants see the sender as "Developer". */
export default function ComposeModal({ busy, onSend, onClose }: Props) {
  const [f, setF] = useState<ComposeForm>(EMPTY_COMPOSE);
  const [shown, setShown] = useState(false);
  const problem = composeProblem(f);
  const set = (patch: Partial<ComposeForm>): void => setF(p => ({ ...p, ...patch }));
  const setOption = (i: number, v: string): void => set({ options: f.options.map((o, idx) => (idx === i ? v : o)) });
  const submit = (e: FormEvent): void => { e.preventDefault(); setShown(true); if (!problem) onSend(toInput(f)); };

  return (
    <Modal title="New notification" className="max-w-lg" sheet showClose onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <h3 className="font-bold text-white text-base pr-10">New notification</h3>
        <ChoicePills label="Kind" options={KINDS} value={f.kind} onChange={v => set({ kind: v as NotificationKind })} />
        <Field label="Title" htmlFor="nt-title"><input id="nt-title" className="input" maxLength={120} value={f.title} onChange={e => set({ title: e.target.value })} autoFocus /></Field>
        <Field label={f.kind === 'poll' ? 'Details (optional)' : 'Message'} htmlFor="nt-body"><textarea id="nt-body" className="input resize-none" rows={4} maxLength={2000} value={f.body} onChange={e => set({ body: e.target.value })} /></Field>
        {f.kind === 'poll' && (
          <div className="space-y-2">
            <p className="label">Options ({MIN_OPTIONS}–{MAX_OPTIONS})</p>
            {f.options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input aria-label={`Option ${i + 1}`} className="input py-1.5 text-sm" maxLength={80} value={o} onChange={e => setOption(i, e.target.value)} />
                {f.options.length > MIN_OPTIONS && <button type="button" aria-label={`Remove option ${i + 1}`} className="btn btn-sm" onClick={() => set({ options: f.options.filter((_, idx) => idx !== i) })}>×</button>}
              </div>
            ))}
            {f.options.length < MAX_OPTIONS && <button type="button" className="btn btn-sm" onClick={() => set({ options: [...f.options, ''] })}>+ Add option</button>}
          </div>
        )}
        <div className="flex items-center gap-2.5"><Toggle enabled={f.popup} label="Show full-screen to admins" onChange={() => set({ popup: !f.popup })} /><span className="text-sm text-zinc-300">Show full-screen to admins the first time they open the app</span></div>
        <div><p className="label">Who gets it</p><AudiencePicker type={f.audienceType} values={f.values} onChange={(audienceType: AudienceType, values) => set({ audienceType, values })} /></div>
        {shown && problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        <button type="submit" className="btn btn-brand w-full" disabled={busy}>{busy ? <><Spinner />Sending…</> : 'Send'}</button>
      </form>
    </Modal>
  );
}
