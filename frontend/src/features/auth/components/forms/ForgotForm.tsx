import { FormEvent, useState } from 'react';
import { forgotPassword, resetPassword } from 'api/access/auth.api';
import { errorMessage } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { digitsOnly } from 'lib/input/input';
import { BackLink, SubmitButton } from './FormBits';

type Step = 'ask' | 'reset' | 'done';

/** Forgot password: the email gets a code, and the code lets the owner choose a new password. Every step has a way back. */
export default function ForgotForm({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<Step>('ask');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [busy, run] = useBusy();

  const attempt = (fn: () => Promise<void>, fallback: string): void => {
    void run(async () => { setError(''); try { await fn(); } catch (e) { setError(errorMessage(e, fallback)); } });
  };
  const ask = (e: FormEvent): void => {
    e.preventDefault();
    attempt(async () => { await forgotPassword(email.trim()); setStep('reset'); }, 'Could not send the code.');
  };
  const reset = (e: FormEvent): void => {
    e.preventDefault();
    if (password !== password2) { setError('Passwords do not match.'); return; }
    attempt(async () => { await resetPassword({ email: email.trim(), code, password }); setStep('done'); }, 'Could not change the password.');
  };
  const alert = error && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{error}</p>;

  if (step === 'done') {
    return (
      <div className="space-y-3 text-center">
        <p className="text-emerald-400 text-sm font-semibold">Password changed</p>
        <button type="button" className="btn btn-brand w-full py-3" onClick={onBack}>Back to log in</button>
      </div>
    );
  }
  if (step === 'reset') {
    return (
      <form onSubmit={reset} className="space-y-3">
        <BackLink onBack={() => { setError(''); setCode(''); setStep('ask'); }} />
        <p className="text-zinc-400 text-xs leading-relaxed">If <span className="text-zinc-200">{email}</span> has an account, we sent it a 6-digit code. Enter it with your new password.</p>
        <div><label className="label" htmlFor="fg-code">6-digit code</label>
          <input id="fg-code" className="input font-mono text-center text-xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(digitsOnly(e.target.value, 6))} autoFocus /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="fg-pw">New password</label><input id="fg-pw" className="input" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
          <div><label className="label" htmlFor="fg-pw2">Repeat</label><input id="fg-pw2" className="input" type="password" autoComplete="new-password" value={password2} onChange={e => setPassword2(e.target.value)} /></div>
        </div>
        {alert}
        <SubmitButton busy={busy} label="Change password" disabled={code.length !== 6 || !password} />
      </form>
    );
  }
  return (
    <form onSubmit={ask} className="space-y-3">
      <BackLink onBack={onBack} />
      <div><label className="label" htmlFor="fg-email">Your email</label>
        <input id="fg-email" className="input" type="email" inputMode="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} autoFocus /></div>
      {alert}
      <SubmitButton busy={busy} label="Email me a code" disabled={!email.trim()} />
    </form>
  );
}
