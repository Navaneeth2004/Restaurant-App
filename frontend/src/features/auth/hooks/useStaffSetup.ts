import { useState } from 'react';
import { setupStaff } from 'api/access/staff.api';
import { errorMessage } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { useAuth } from 'state/auth/useAuth';
import { useDevice } from 'state/device/useDevice';
import { setupProblem } from './staff-setup';

/** "Choose your name and PIN" after joining with a pairing code. On success the person is signed in. */
export function useStaffSetup() {
  const { login } = useAuth();
  const { refresh } = useDevice();
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, run] = useBusy();

  const submit = (): void => {
    const problem = setupProblem(name, pin, confirm);
    if (problem) { setError(problem); return; }
    void run(async () => {
      setError('');
      try {
        const { sessionToken, ...user } = await setupStaff({ name: name.trim(), pin });
        login(user, sessionToken);
        refresh();
      } catch (e) { setError(errorMessage(e, 'Could not save your account.')); }
    });
  };
  const edit = (set: (v: string) => void) => (v: string): void => { set(v); setError(''); };
  return { name, pin, confirm, error, busy, submit, setName: edit(setName), setPin: edit(setPin), setConfirm: edit(setConfirm) };
}
