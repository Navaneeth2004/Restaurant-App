import { useCallback, useState } from 'react';
import { getPushInfo, subscribePush, unsubscribePush } from 'api/push/push.api';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';

/** Why alerts for a closed app cannot be turned on here, or whether they are on. */
export type PushStatus = 'unsupported' | 'insecure' | 'blocked' | 'off' | 'on';

const toKey = (base64: string): Uint8Array => {
  const raw = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

function limit(): PushStatus | null {
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission === 'denied' ? 'blocked' : null;
}

/** "Alert me on this phone even when the app is closed": asks the browser for permission, then tells the server where to send alerts. */
export function usePushAlerts() {
  const { busy, run } = useToastAction();
  const [on, setOn] = useState<boolean | null>(null);
  const load = useCallback((signal: AbortSignal) => getPushInfo(signal).then(i => { setOn(i.subscribed); return i; }), []);
  const info = useAsync(load);

  const turnOn = (): Promise<boolean> => run(async () => {
    if (!info.data) return;
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Alerts are blocked. Allow notifications for this site in the browser settings.');
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) throw new Error('Open the installed app (not a test copy) to turn alerts on.');
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(info.data.key) });
    await subscribePush(sub.toJSON());
    setOn(true);
  }, { success: 'Alerts are on for this phone', failure: 'Could not turn alerts on' });

  const turnOff = (): Promise<boolean> => run(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) { await unsubscribePush(sub.endpoint); await sub.unsubscribe(); }
    setOn(false);
  }, { success: 'Alerts are off for this phone', failure: 'Could not turn alerts off' });

  const status: PushStatus | null = limit() ?? (on === null ? null : on ? 'on' : 'off');
  return { status, busy, turnOn, turnOff };
}
