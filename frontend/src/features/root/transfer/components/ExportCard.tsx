import Spinner from 'components/ui/feedback/Spinner';
import Toggle from 'components/ui/base/Toggle';
import { Field, Section } from '../../ui/Layout';
import { useExport } from '../hooks/useExport';

function Option({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: () => void }) {
  return (
    <li className="flex items-start gap-3">
      <Toggle enabled={on} label={label} onChange={onChange} />
      <div><p className="text-sm text-zinc-200">{label}</p><p className="text-zinc-500 text-xs leading-snug">{hint}</p></div>
    </li>
  );
}

export default function ExportCard() {
  const x = useExport();
  const { form, patch } = x;
  return (
    <Section title="Export">
      <p className="text-zinc-400 text-xs leading-relaxed mb-4">One file with your subscriptions, screen switches, bill styles (designs, rules and pictures), restaurant details and their owners’ logins. Tick what else to include.</p>
      <ul className="space-y-3 mb-4">
        <Option label="Every restaurant’s data" hint="Orders, menu, tables, staff and photos. Needed to bring a restaurant back with everything it had." on={form.tenants} onChange={() => patch('tenants', !form.tenants)} />
        <Option label="Support tickets" hint="With their screenshots." on={form.tickets} onChange={() => patch('tickets', !form.tickets)} />
        <Option label="Audit log" hint="Everything restaurants and you did in the console." on={form.audit} onChange={() => patch('audit', !form.audit)} />
      </ul>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Passphrase (optional)" htmlFor="ex-pass" hint="Encrypts the file. Without one, owner password hashes sit in the file in readable form.">
          <input id="ex-pass" className="input" type="password" autoComplete="new-password" value={form.passphrase} onChange={e => patch('passphrase', e.target.value)} /></Field>
        <Field label="Repeat passphrase" htmlFor="ex-confirm" hint="If you lose the passphrase, nobody can open the file.">
          <input id="ex-confirm" className="input" type="password" autoComplete="new-password" value={form.confirm} onChange={e => patch('confirm', e.target.value)} disabled={form.passphrase === ''} /></Field>
      </div>
      <div className="mt-3 sm:max-w-xs">
        <Field label="Your root password" htmlFor="ex-pw"><input id="ex-pw" className="input" type="password" autoComplete="current-password" value={form.password} onChange={e => patch('password', e.target.value)} /></Field>
      </div>
      {form.password !== '' && x.problem && <p role="alert" className="text-red-400 text-xs mt-3">{x.problem}</p>}
      <button type="button" className="btn btn-brand mt-4 w-full sm:w-auto" disabled={x.busy || x.problem !== null} onClick={() => void x.download()}>
        {x.busy ? <><Spinner />Preparing…</> : 'Download export'}
      </button>
    </Section>
  );
}
