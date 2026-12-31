import { useAuth } from 'state/auth/useAuth';
import { useLeakAlerts } from './useLeakAlerts';

/** Mounted once for the whole app; does nothing for anyone but an admin. */
export default function LeakAlerts() {
  const { user } = useAuth();
  useLeakAlerts(user?.role === 'admin');
  return null;
}
