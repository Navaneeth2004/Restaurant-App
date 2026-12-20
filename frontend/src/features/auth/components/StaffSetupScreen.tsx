import { FormEvent } from 'react';
import PinFields from 'features/admin/staff/components/PinFields';
import { useDevice } from 'state/device/useDevice';
import { useStaffSetup } from '../hooks/useStaffSetup';
import ConnectShell from './ConnectShell';
import { SubmitButton } from './forms/FormBits';

/** Shown to a person whose device just joined with a pairing code: they choose their own name and PIN (typed twice). */
export default function StaffSetupScreen({ onSkip }: { onSkip: () => void }) {
  const s = useStaffSetup();
  const { status } = useDevice();
  const role = status?.device?.role_lock ?? 'waiter';
  const submit = (e: FormEvent): void => { e.preventDefault(); s.submit(); };

  return (
    <ConnectShell title="Welcome!" subtitle={`You are joining ${status?.restaurant?.name ?? 'the restaurant'} as ${role}`}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label" htmlFor="setup-name">Your name</label>
          <input id="setup-name" className="input" placeholder="e.g. Ravi" maxLength={40} value={s.name} onChange={e => s.setName(e.target.value)} autoFocus />
        </div>
        <PinFields pin={s.pin} confirm={s.confirm} pinLabel="Choose your PIN (4–6 digits)" onPin={s.setPin} onConfirm={s.setConfirm} />
        <p className="text-zinc-600 text-[11px] leading-snug">You will type this PIN every time you sign in. Do not share it.</p>
        {s.error && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{s.error}</p>}
        <SubmitButton busy={s.busy} label="Save and continue" disabled={!s.name.trim() || !s.pin || !s.confirm} />
        <button type="button" className="block mx-auto text-xs text-zinc-500 hover:text-white" onClick={onSkip}>I already have a PIN</button>
      </form>
    </ConnectShell>
  );
}
