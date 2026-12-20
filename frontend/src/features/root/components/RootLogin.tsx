import { FormEvent, useState } from 'react';
import { errorMessage } from 'api/errors';
import Spinner from 'components/ui/feedback/Spinner';
import ThemeToggle from 'components/ui/base/ThemeToggle';
import { useBusy } from 'hooks/async/useBusy';
import { digitsOnly } from 'lib/input/input';

interface Props { onLogin: (email: string, password: string) => Promise<void>; onVerify: (email: string, code: string) => Promise<void> }

/** Step 1: email + password. Step 2: the 6-digit code that was emailed to that address. */
export default function RootLogin({ onLogin, onVerify }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [error, setError] = useState('');
  const [busy, run] = useBusy();

  const attempt = (fn: () => Promise<void>, fallback: string): void => {
    setError('');
    void run(async () => { try { await fn(); } catch (err) { setError(errorMessage(err, fallback)); } });
  };
  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (step === 'password') attempt(async () => { await onLogin(email.trim(), password); setStep('code'); }, 'Login failed');
    else attempt(() => onVerify(email.trim(), code), 'Could not verify the code');
  };

  return (
    <div className="min-h-app bg-surface flex items-center justify-center p-4">
      <div className="fixed top-4 right-4"><ThemeToggle /></div>
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface-card p-5 sm:p-6 space-y-3">
        <div className="text-center mb-2"><h1 className="font-display font-bold text-xl text-white">Root console</h1><p className="text-zinc-500 text-xs mt-1">Platform administration</p></div>
        {step === 'password' ? (
          <>
            <div><label className="label" htmlFor="root-email">Email</label><input id="root-email" className="input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} autoFocus /></div>
            <div><label className="label" htmlFor="root-pass">Password</label><input id="root-pass" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
          </>
        ) : (
          <>
            <p className="text-zinc-400 text-xs leading-relaxed">We emailed a 6-digit code to <span className="text-zinc-200">{email}</span>.</p>
            <div><label className="label" htmlFor="root-code">6-digit code</label>
              <input id="root-code" className="input font-mono text-center text-xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(digitsOnly(e.target.value, 6))} autoFocus /></div>
          </>
        )}
        {error && <div role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{error}</div>}
        <button type="submit" className="btn btn-brand w-full py-3" disabled={busy || (step === 'password' ? !email || !password : code.length !== 6)}>
          {busy ? <Spinner /> : step === 'password' ? 'Continue' : 'Sign in'}
        </button>
        {step === 'code' && <button type="button" className="block mx-auto text-xs text-zinc-500 hover:text-white" onClick={() => { setStep('password'); setCode(''); setError(''); }}>← Back</button>}
      </form>
    </div>
  );
}
