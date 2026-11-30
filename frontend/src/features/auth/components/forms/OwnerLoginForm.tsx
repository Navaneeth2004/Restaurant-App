import { FormEvent, useState } from 'react';
import { ownerLogin } from 'api/access/auth.api';
import { errorMessage } from 'api/errors';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useBusy } from 'hooks/async/useBusy';
import { BackLink, SubmitButton } from './FormBits';

interface Props { onDone: () => void; onBack: () => void; onVerify: (email: string) => void; onForgot: () => void }
interface Choice { id: string; name: string }

export default function OwnerLoginForm({ onDone, onBack, onVerify, onForgot }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, run] = useBusy();

  const login = (restaurantId?: string): void => {
    void run(async () => {
      setError(null);
      try {
        const r = await ownerLogin({ email: email.trim(), password, restaurant_id: restaurantId });
        if (r.needs_verification) onVerify(r.email);       // registered but never verified: the code screen comes before the app
        else if (r.needs_restaurant) setChoices(r.restaurants);
        else onDone();
      } catch (e) { setError(e); }
    });
  };

  if (choices) {
    return (
      <div className="space-y-3">
        <BackLink onBack={() => { setChoices(null); setError(null); }} />
        <p className="text-white text-sm font-semibold">Which restaurant is this device for?</p>
        {choices.map(c => <button key={c.id} type="button" className="btn w-full py-3" disabled={busy} onClick={() => login(c.id)}>{c.name}</button>)}
        <ErrorNotice error={error} />
      </div>
    );
  }

  const submit = (e: FormEvent): void => { e.preventDefault(); login(); };
  return (
    <form onSubmit={submit} className="space-y-3">
      <BackLink onBack={onBack} />
      <div>
        <label className="label" htmlFor="owner-email">Email</label>
        <input id="owner-email" className="input" type="email" inputMode="email" autoComplete="username" placeholder="you@restaurant.com" value={email} onChange={e => setEmail(e.target.value)} autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="owner-password">Password</label>
        <input id="owner-password" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
      </div>
      {error ? <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{errorMessage(error, 'Login failed')}</p> : null}
      <SubmitButton busy={busy} label="Log in & connect this device" disabled={!email.trim() || !password} />
      <button type="button" className="block mx-auto text-xs text-zinc-500 hover:text-white" onClick={onForgot}>Forgot your password?</button>
    </form>
  );
}
