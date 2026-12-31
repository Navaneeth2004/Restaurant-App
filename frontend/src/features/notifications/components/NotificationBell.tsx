import { useState } from 'react';
import { timeAgo } from 'lib/format/local-time';
import { badgeText } from 'lib/notifications/notifications';
import { useAuth } from 'state/auth/useAuth';
import { useNotifications } from 'state/notifications/useNotifications';
import NotificationReader from './NotificationReader';
import PrintProblems from './PrintProblems';
import { usePrintProblems } from './usePrintProblems';

const BELL = 'M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0';
const RECENT = 6;

/** Top-bar bell: unread badge, a short dropdown, and the full-screen reader. Every role sees it. */
export default function NotificationBell() {
  const { items, unread, sender } = useNotifications();
  const [open, setOpen] = useState(false);
  const [reader, setReader] = useState<{ id: number | null } | null>(null);
  const { user } = useAuth();
  const printing = usePrintProblems(user?.role === 'admin' || user?.role === 'supervisor' || user?.role === 'waiter');
  const badge = badgeText(unread + printing.problems.length);
  const show = (id: number | null): void => { setOpen(false); setReader({ id }); };

  return (
    <div className="relative">
      <button type="button" aria-label={badge ? `Notifications, ${unread} unread${printing.problems.length ? `, ${printing.problems.length} tickets not printed` : ''}` : 'Notifications'} aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="relative w-9 h-9 rounded-lg border border-surface-border text-zinc-400 hover:text-white hover:bg-surface-raised flex items-center justify-center transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d={BELL} /></svg>
        {badge && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-500 text-white text-[10px] font-bold flex items-center justify-center">{badge}</span>}
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close notifications" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          {/* phone: pinned under the top bar across the screen (the bell is not at the edge, so an anchored box would be cut off) */}
          <div className="fixed left-3 right-3 top-[3.75rem] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 z-50 rounded-xl border border-surface-border bg-surface-card shadow-2xl overflow-hidden">
            <PrintProblems {...printing} />
            <p className="px-4 py-2.5 border-b border-surface-border text-[10px] font-bold uppercase tracking-widest text-zinc-500">Notifications · from {sender}</p>
            {items.length === 0 && <p className="px-4 py-6 text-center text-zinc-500 text-xs">Nothing here yet.</p>}
            <ul className="max-h-[60dvh] sm:max-h-72 overflow-y-auto">
              {items.slice(0, RECENT).map(i => (
                <li key={i.id}>
                  <button type="button" onClick={() => show(i.id)} className="w-full text-left px-4 py-2.5 flex items-start gap-2.5 hover:bg-surface-raised border-b border-surface-border/60 last:border-0">
                    <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${i.read ? 'bg-transparent' : 'bg-brand-500'}`} aria-hidden="true" />
                    <span className="min-w-0"><span className="block text-white text-xs font-semibold truncate">{i.title}</span><span className="block text-zinc-500 text-[10px]">{timeAgo(i.created_at)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => show(null)} className="w-full px-4 py-2.5 text-xs font-semibold text-brand-400 hover:bg-surface-raised border-t border-surface-border">View all</button>
          </div>
        </>
      )}
      {reader && <NotificationReader initialId={reader.id} onClose={() => setReader(null)} />}
    </div>
  );
}
