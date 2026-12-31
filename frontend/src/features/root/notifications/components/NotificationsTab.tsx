import { useState } from 'react';
import PageBar from 'components/layout/PageBar';
import Badge from 'components/ui/feedback/Badge';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { usePaging } from 'hooks/browser/usePaging';
import { timeAgo } from 'lib/format/local-time';
import type { RootNotification } from 'types/office/notifications';
import { useRootNotifications } from '../hooks/useRootNotifications';
import CompanyName from './CompanyName';
import ComposeModal from './ComposeModal';
import NotificationDetail from './NotificationDetail';

const PER_PAGE = 20;
const NONE: RootNotification[] = [];

/** Root console → Notifications: updates, messages and polls for restaurants. Welcome, plan and ticket notices are automatic and not listed. */
export default function NotificationsTab() {
  const n = useRootNotifications();
  const [composing, setComposing] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const rows = n.list.data;
  const paged = usePaging(rows ?? NONE, PER_PAGE, '');

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <h2 className="text-white font-bold text-sm">Notifications</h2>
          <p className="text-zinc-500 text-xs mt-0.5 max-w-xl leading-relaxed">Updates, messages and polls for restaurants. They show the sender name below ("Developer" until you set one) and appear on the bell within seconds.</p>
        </div>
        <button type="button" className="btn btn-brand btn-sm" onClick={() => setComposing(true)}>+ New notification</button>
      </div>
      <CompanyName />
      <ErrorNotice error={n.list.error} onRetry={n.list.reload} fallback="Could not load the notifications" />
      {rows === null ? (!n.list.error && <PageSpinner />) : rows.length === 0 ? <p className="text-zinc-600 text-xs text-center py-10">Nothing sent yet.</p> : (
        <ul className="rounded-xl border border-surface-border bg-surface-card divide-y divide-surface-border overflow-hidden">
          {paged.slice.map(r => (
            <li key={r.id}>
              <button type="button" onClick={() => setOpenId(r.id)} className="w-full text-left px-4 py-3 hover:bg-surface-raised/50">
                <span className="flex items-center gap-2 flex-wrap"><Badge tone={r.kind === 'poll' ? 'indigo' : 'brand'}>{r.kind}</Badge><span className="text-white text-sm font-semibold">{r.title}</span>{r.poll?.closed && <Badge>closed</Badge>}</span>
                <span className="block text-zinc-500 text-[11px] mt-0.5">{r.audience} · {r.recipients} restaurants · read by {r.read_count} · {timeAgo(r.created_at)}{r.poll ? ` · ${r.poll.counts.reduce((s, c) => s + c.votes, 0)} votes` : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {paged.total > PER_PAGE && <PageBar label="Notification pages" page={paged.page} pages={paged.pages} total={paged.total} perPage={PER_PAGE} onPage={paged.setPage} />}
      {composing && <ComposeModal busy={n.busy} onClose={() => setComposing(false)} onSend={input => { void n.create(input).then(ok => { if (ok) setComposing(false); }); }} />}
      {openId !== null && <NotificationDetail id={openId} onClose={() => setOpenId(null)} onChanged={n.list.reload} />}
    </div>
  );
}
