import { useEffect } from 'react';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import ToastProvider from 'state/toast/ToastProvider';
import { useRootSession } from '../hooks/useRootSession';
import RootLogin from './RootLogin';
import RootShell from './RootShell';

/** The platform operator's console, opened at /root. Root accounts are created on the server only (scripts/admin.js create-root). */
export default function RootApp() {
  const { email, login, verify, logout } = useRootSession();
  useEffect(() => { document.title = 'Root console'; }, []);
  return (
    <ToastProvider>
      {email === undefined ? <PageSpinner /> : email === null ? <RootLogin onLogin={login} onVerify={verify} /> : <RootShell email={email} onLogout={() => void logout()} />}
    </ToastProvider>
  );
}
