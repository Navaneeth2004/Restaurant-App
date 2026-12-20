import { useCallback, useRef, useState } from 'react';
import { confirmRootPassword } from 'api/platform/root.api';
import { errorMessage, isApiError } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';

/**
 * Dangerous root actions are refused with `root_password_required` until the root password was typed again recently.
 * `guard(action)` runs the action; if it is refused, it asks for the password (the `prompt` is then not null), and
 * on success runs the action once more. Cancelling gives back the original refusal.
 */
export function useRootConfirm() {
  const pending = useRef<((ok: boolean) => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, run] = useBusy();

  const ask = useCallback((): Promise<boolean> => new Promise<boolean>((resolve) => { pending.current = resolve; setError(''); setOpen(true); }), []);
  const finish = useCallback((ok: boolean): void => { const resolve = pending.current; pending.current = null; setOpen(false); resolve?.(ok); }, []);

  const guard = useCallback(async <T>(action: () => Promise<T>): Promise<T> => {
    try { return await action(); }
    catch (e) {
      if (!isApiError(e) || e.code !== 'root_password_required' || !(await ask())) throw e;
      return action();
    }
  }, [ask]);

  const submit = useCallback((password: string): void => {
    void run(async () => {
      try { await confirmRootPassword(password); finish(true); }
      catch (e) { setError(errorMessage(e, 'Could not confirm the password.')); }
    });
  }, [run, finish]);

  return { guard, prompt: open ? { busy, error, submit, cancel: () => finish(false) } : null };
}
