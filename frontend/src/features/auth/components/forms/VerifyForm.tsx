import { FormEvent, useState } from 'react';
import { resendSignupCode, verifySignup } from 'api/access/auth.api';
import { errorMessage } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { useCountdown } from 'hooks/time/useCountdown';
import { digitsOnly } from 'lib/input/input';
import { BackLink, SubmitButton } from './FormBits';

interface Props { email: string; onDone: () => void; onBack: () => void }
const RESEND_AFTER_MS = 60_000;
const later = (): string => new Date(Date.now() + RESEND_AFTER_MS).toISOString();

/** The 6-digit code from the sign-up email. Only after it is right does the app open. */
export default function VerifyForm({ email, onDone, onBack }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [until, setUntil] = useState<string>(later);
  const wait = useCountdown(until);
  const [busy, run] = useBusy();

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    void run(async () => {
      setError('');
      try { await verifySignup({ email, code }); onDone(); }
      catch (err) { setError(errorMessage(err, 'Could not verify the code.')); }
    });
  };
  const resend = (): void => {
    void run(async () => {
      setError(''); setNote('');
      try { await resendSignupCode(email); setUntil(later()); setNote('A new code is on its way.'); }
      catch (err) { setError(errorMessage(err, 'Could not send a new code.')); }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <BackLink onBack={onBack} />
      <div>
        <p className="text-white text-sm font-semibold">Verify your email</p>
        <p className="text-zinc-500 text-xs mt-1 leading-relaxed">We sent a 6-digit code to <span className="text-zinc-300">{email}</span>. Enter it to open your restaurant. Check your spam folder if it does not arrive.</p>
      </div>
      <div>
        <label className="label" htmlFor="verify-code">6-digit code</label>
        <input id="verify-code" className="input font-mono text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" value={code} onChange={e => setCode(digitsOnly(e.target.value, 6))} autoFocus />
      </div>
      {note && <p role="status" className="text-emerald-400 text-xs">{note}</p>}
      {error && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{error}</p>}
      <SubmitButton busy={busy} disabled={code.length !== 6} label="Verify and continue" />
      <button type="button" className="block mx-auto text-xs text-zinc-500 hover:text-white disabled:opacity-50 disabled:hover:text-zinc-500" disabled={busy || wait > 0} onClick={resend}>
        {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
      </button>
    </form>
  );
}
