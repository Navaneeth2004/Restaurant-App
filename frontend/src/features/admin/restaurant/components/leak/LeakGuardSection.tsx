import SectionCard from 'components/ui/base/SectionCard';
import Toggle from 'components/ui/base/Toggle';
import { useSettings } from 'state/settings/useSettings';
import PushAlerts from './PushAlerts';
import { useLeakGuard } from './useLeakGuard';

const EVENTS = [
  { key: 'leak_cancel', text: 'Food cancelled after it was cooked, served or the bill was printed' },
  { key: 'leak_comp', text: 'A bill made complimentary (free)' },
  { key: 'leak_delete', text: 'A bill deleted' },
  { key: 'leak_credit', text: 'A refund with a credit note' },
  { key: 'leak_edit', text: 'How a closed bill was paid was changed' },
  { key: 'leak_late', text: 'A missed bill added afterwards' },
] as const;
const AMOUNTS = [
  { key: 'leak_discount_amount', text: 'A discount of at least' },
  { key: 'leak_short_amount', text: 'A bill closed short by at least' },
  { key: 'leak_shift_diff', text: 'A cash drawer count off by at least' },
] as const;

/** Leak Guard: the owner picks what alerts them at once (on screen and by email) and from what amount. It only tells; it never blocks a sale. */
export default function LeakGuardSection() {
  const g = useLeakGuard();
  const sym = useSettings().currency_symbol || '₹';
  const on = g.flag('leak_alerts', false);
  const ask = (): void => { if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission(); };
  return (
    <SectionCard title="Leak Guard" badge={on ? 'On' : 'Off'}
      desc="Be told the moment something that can lose money happens: your screen shows it with a buzz, your phone is alerted even when the app is closed, and an email follows when no phone alert got through. It only tells you, it never stops a sale. Every approval is also kept in Reports → Control.">
      <div className="flex items-center gap-2.5">
        <Toggle enabled={on} label="Alert me" onChange={() => { ask(); void g.toggle('leak_alerts', false); }} />
        <span className="text-sm text-zinc-300">Alert me when these happen</span>
      </div>
      {on && (
        <div className="mt-4 space-y-3">
          {EVENTS.map(e => (
            <div key={e.key} className="flex items-center gap-2.5">
              <Toggle enabled={g.flag(e.key, true)} label={e.text} onChange={() => { void g.toggle(e.key, true); }} />
              <span className="text-sm text-zinc-300">{e.text}</span>
            </div>
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {AMOUNTS.map(a => (
              <div key={a.key}><label className="label" htmlFor={`lg-${a.key}`}>{a.text} ({sym})</label>
                <input id={`lg-${a.key}`} className="input font-mono" inputMode="decimal" placeholder="Never" value={g.amount(a.key)}
                  onChange={e => g.type(a.key, e.target.value.replace(/[^\d.]/g, ''))} onBlur={() => { void g.commit(a.key); }} />
                <p className="text-zinc-600 text-[11px] mt-1">Empty = never. 0 = every one.</p></div>
            ))}
          </div>
          <div className="flex items-center gap-2.5 pt-2">
            <Toggle enabled={g.flag('leak_email', true)} label="Also email me" onChange={() => { void g.toggle('leak_email', true); }} />
            <span className="text-sm text-zinc-300">Also email me (grouped, at most one email a minute)</span>
          </div>
          <PushAlerts />
          <p className="text-zinc-600 text-[11px]">The screen alert shows on any device where an admin is signed in. To be reached with the app closed, turn on the phone alert above on that phone; the email is then only sent when no phone alert got through.</p>
        </div>
      )}
    </SectionCard>
  );
}
