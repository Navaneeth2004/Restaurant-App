import { FormEvent, useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Toggle from 'components/ui/base/Toggle';
import Spinner from 'components/ui/feedback/Spinner';
import BillPreview from 'features/billing/components/BillPreview';
import type { BillStyleInput } from 'types/office/bill-styles';
import { Field } from '../../ui/Layout';
import { StyleForm, styleProblem, toStyleInput } from '../hooks/style-form';
import SpecFields from './SpecFields';

interface Props { title: string; initial: StyleForm; busy: boolean; onSave: (input: BillStyleInput) => void; onClose: () => void }

/** Design a bill style with a live sample bill next to the fields. Price 0 = free for everyone (rules can still hide or unlock it). */
export default function StyleEditor({ title, initial, busy, onSave, onClose }: Props) {
  const [form, setForm] = useState<StyleForm>(initial);
  const [shown, setShown] = useState(false);
  const problem = styleProblem(form);
  const set = (patch: Partial<StyleForm>): void => setForm(f => ({ ...f, ...patch }));
  const submit = (e: FormEvent): void => { e.preventDefault(); setShown(true); if (!problem) onSave(toStyleInput(form)); };

  return (
    <Modal title={title} className="max-w-4xl" sheet showClose onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <h3 className="font-bold text-white text-base pr-10">{title}</h3>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr),minmax(0,18rem)] gap-5 items-start">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Name" htmlFor="bs-name"><input id="bs-name" className="input" maxLength={60} value={form.name} onChange={e => set({ name: e.target.value })} autoFocus /></Field>
              <Field label="Price (0 = free)" htmlFor="bs-price" hint="Whole number, in the restaurant's currency"><input id="bs-price" className="input font-mono" type="number" min={0} value={form.price} onChange={e => set({ price: e.target.value })} /></Field>
            </div>
            <Field label="Description" htmlFor="bs-desc"><input id="bs-desc" className="input" maxLength={300} value={form.description} onChange={e => set({ description: e.target.value })} /></Field>
            <div className="flex items-center gap-2.5"><Toggle enabled={form.published} label="Published" onChange={() => set({ published: !form.published })} /><span className="text-sm text-zinc-300">Published (restaurants can see it)</span></div>
            <SpecFields spec={form.spec} onChange={spec => set({ spec })} />
          </div>
          <div className="lg:sticky lg:top-2"><p className="label">Live preview</p><BillPreview spec={form.spec} id="draft" /></div>
        </div>
        {shown && problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy}>{busy ? <><Spinner />Saving…</> : 'Save style'}</button>
        </div>
      </form>
    </Modal>
  );
}
