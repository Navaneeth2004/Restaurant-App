import { useCallback, useEffect, useState } from 'react';
import { rootLogin, rootLogout, rootMe, rootVerify } from 'api/platform/root.api';
import { WINDOW_EVENTS } from 'config/events';

/** undefined = still checking, null = signed out, string = the signed-in root email. Sign-in is two steps: login (mails a code), then verify. */
export function useRootSession() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const ctrl = new AbortController();
    rootMe(ctrl.signal).then(d => setEmail(d.email)).catch(() => { if (!ctrl.signal.aborted) setEmail(null); });
    const lost = (): void => setEmail(null);
    window.addEventListener(WINDOW_EVENTS.rootAuthLost, lost);
    return () => { ctrl.abort(); window.removeEventListener(WINDOW_EVENTS.rootAuthLost, lost); };
  }, []);

  const login = useCallback(async (address: string, password: string): Promise<void> => { await rootLogin(address, password); }, []);
  const verify = useCallback(async (address: string, code: string): Promise<void> => { setEmail((await rootVerify(address, code)).email); }, []);
  const logout = useCallback(async (): Promise<void> => { try { await rootLogout(); } catch { /* the cookie is cleared by the server or already gone */ } setEmail(null); }, []);
  return { email, login, verify, logout };
}
