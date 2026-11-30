import { useCallback, useEffect, useState } from 'react';
import { rootLogin, rootLogout, rootMe, rootVerify } from 'api/platform/root.api';
import { WINDOW_EVENTS } from 'config/events';
import { clearRootTab } from 'lib/browser/root-tab';

/** How often this tab checks it is still THE root session (a login in another tab ends it). */
const CHECK_MS = 15_000;

/** undefined = still checking, null = signed out, string = the signed-in root email. Sign-in is two steps: login (mails a code), then verify. */
export function useRootSession() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const ctrl = new AbortController();
    rootMe(ctrl.signal).then(d => setEmail(d.email)).catch(() => { if (!ctrl.signal.aborted) setEmail(null); });
    const lost = (): void => setEmail(null);
    window.addEventListener(WINDOW_EVENTS.rootAuthLost, lost);
    const id = setInterval(() => { rootMe().then(d => { if (!d.email) setEmail(null); }).catch(() => undefined); }, CHECK_MS);
    return () => { ctrl.abort(); clearInterval(id); window.removeEventListener(WINDOW_EVENTS.rootAuthLost, lost); };
  }, []);

  const login = useCallback(async (address: string, password: string): Promise<void> => { await rootLogin(address, password); }, []);
  const verify = useCallback(async (address: string, code: string): Promise<void> => { setEmail((await rootVerify(address, code)).email); }, []);
  const logout = useCallback(async (): Promise<void> => {
    try { await rootLogout(); } catch { /* the cookie is cleared by the server or already gone */ }
    clearRootTab();
    setEmail(null);
  }, []);
  return { email, login, verify, logout };
}
