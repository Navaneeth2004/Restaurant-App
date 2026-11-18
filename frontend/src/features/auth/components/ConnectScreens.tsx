import { useState } from 'react';
import { ROUTES } from 'config/routes';
import ConnectShell from './ConnectShell';
import ForgotForm from './forms/ForgotForm';
import OwnerLoginForm from './forms/OwnerLoginForm';
import PairForm from './forms/PairForm';
import RegisterForm from './forms/RegisterForm';
import VerifyForm from './forms/VerifyForm';

type Mode = 'choose' | 'owner' | 'register' | 'pair' | 'verify' | 'forgot';
interface Props { registrationOpen: boolean; notice: string | null; onLinked: () => void }

export default function ConnectScreens({ registrationOpen, notice, onLinked }: Props) {
  const onPairPage = window.location.pathname === ROUTES.pair;
  const initialCode = new URLSearchParams(window.location.search).get('code') ?? '';
  const [mode, setMode] = useState<Mode>(onPairPage ? 'pair' : 'choose');
  const [verifyEmail, setVerifyEmail] = useState('');

  const done = (): void => {
    if (window.location.pathname === ROUTES.pair) window.history.replaceState(null, '', '/');
    onLinked();
  };
  const back = (): void => setMode('choose');
  const verify = (email: string): void => { setVerifyEmail(email); setMode('verify'); };

  return (
    <ConnectShell notice={notice}>
      {mode === 'choose' && (
        <div className="space-y-3">
          <button type="button" className="btn btn-brand w-full py-3" onClick={() => setMode('owner')}>I'm the owner — log in</button>
          <button type="button" className="btn w-full py-3" onClick={() => setMode('pair')}>I'm staff — connect with a code</button>
          {registrationOpen && (
            <button type="button" className="w-full text-xs text-zinc-500 hover:text-white pt-2" onClick={() => setMode('register')}>New restaurant? Create an account</button>
          )}
          <p className="text-zinc-600 text-[11px] leading-relaxed pt-1">
            Staff: ask your manager for a 6-digit code (Admin → Devices). You will then sign in with your own PIN.
          </p>
        </div>
      )}
      {mode === 'owner' && <OwnerLoginForm onDone={done} onBack={back} onVerify={verify} onForgot={() => setMode('forgot')} />}
      {mode === 'register' && <RegisterForm onVerify={verify} onBack={back} />}
      {mode === 'verify' && <VerifyForm email={verifyEmail} onDone={done} onBack={back} />}
      {mode === 'forgot' && <ForgotForm onBack={() => setMode('owner')} />}
      {mode === 'pair' && <PairForm initialCode={initialCode} onDone={done} onBack={back} />}
    </ConnectShell>
  );
}
