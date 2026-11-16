import { useRef } from 'react';
import Spinner from 'components/ui/feedback/Spinner';
import { Field, Section } from '../../ui/Layout';
import { useImport } from '../hooks/useImport';
import ImportSummary from './ImportSummary';

export default function ImportCard() {
  const i = useImport();
  const input = useRef<HTMLInputElement>(null);
  return (
    <Section title="Import">
      <p className="text-zinc-400 text-xs leading-relaxed mb-4">Restore from an export file, for example on a new server. Nothing is overwritten: whatever already exists here is skipped, so importing the same file twice is safe. Files up to 250 MB.</p>
      <div className="flex items-center gap-3 flex-wrap mb-3">
        <button type="button" className="btn btn-sm" disabled={i.busy} onClick={() => input.current?.click()}>Choose export file</button>
        <span className="text-zinc-400 text-xs truncate">{i.file ? i.file.name : 'No file chosen'}</span>
        <input ref={input} type="file" accept=".zip,.enc" aria-label="Export file" className="hidden" onChange={e => { i.setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
        <Field label="Passphrase" htmlFor="im-pass" hint="Only if the file is encrypted."><input id="im-pass" className="input" type="password" autoComplete="off" value={i.passphrase} onChange={e => i.setPassphrase(e.target.value)} /></Field>
        <Field label="Your root password" htmlFor="im-pw"><input id="im-pw" className="input" type="password" autoComplete="current-password" value={i.password} onChange={e => i.setPassword(e.target.value)} /></Field>
      </div>
      <button type="button" className="btn btn-brand mt-4" disabled={i.busy || !i.ready} onClick={() => void i.start()}>
        {i.busy ? <><Spinner />Importing…</> : 'Import file'}
      </button>
      {i.result && <ImportSummary result={i.result} />}
    </Section>
  );
}
