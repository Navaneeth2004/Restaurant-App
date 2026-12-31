import { EVENTS } from 'config/events';
import { useSocketEvent } from 'realtime/useSocketEvent';
import { useToast } from 'state/toast/useToast';

export interface LeakAlert { kind: string; text: string; at: string }

const BUZZ_MS = [200, 100, 200];

/** Browser notification (only if the owner allowed it on this device): it shows even when the app is in another tab. */
function notify(text: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try { new Notification('Leak Guard', { body: text, tag: 'leak-guard' }); } catch { /* some phones only allow notifications from a service worker */ }
}

/** The owner's open devices: a red message on screen, a buzz and (when allowed) a notification, the moment an alert happens. */
export function useLeakAlerts(enabled: boolean): void {
  const toast = useToast();
  useSocketEvent<LeakAlert>(EVENTS.leakAlert, a => {
    if (!enabled) return;
    toast(`Leak Guard: ${a.text}`, 'error');
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(BUZZ_MS);
    notify(a.text);
  });
}
