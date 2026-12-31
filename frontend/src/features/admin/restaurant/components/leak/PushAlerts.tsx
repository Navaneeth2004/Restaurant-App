import Toggle from 'components/ui/base/Toggle';
import { usePushAlerts, type PushStatus } from './usePushAlerts';

const WHY: Record<Exclude<PushStatus, 'on' | 'off'>, string> = {
  insecure: 'Phone alerts need a secure (https) address. On a restaurant network address that starts with http they cannot be turned on; the screen alert and the email still work.',
  unsupported: 'This browser cannot send alerts to a closed app. On an iPhone, add the app to the Home Screen first, then open it from there.',
  blocked: 'Alerts are blocked for this site. Allow notifications in the browser settings, then come back here.',
};

/** Turns "buzz this phone even when the app is closed" on for the browser being used. The email is only sent when no phone alert got through. */
export default function PushAlerts() {
  const p = usePushAlerts();
  if (p.status === null) return null;
  if (p.status !== 'on' && p.status !== 'off') return <p className="text-zinc-500 text-[11px]">Alerts on this phone when the app is closed: unavailable here. {WHY[p.status]}</p>;
  const on = p.status === 'on';
  return (
    <div className="flex items-center gap-2.5 pt-2">
      <Toggle enabled={on} label="Alert this phone when the app is closed" onChange={() => { void (on ? p.turnOff() : p.turnOn()); }} />
      <span className="text-sm text-zinc-300">Alert this phone even when the app is closed{p.busy ? '…' : ''}</span>
    </div>
  );
}
