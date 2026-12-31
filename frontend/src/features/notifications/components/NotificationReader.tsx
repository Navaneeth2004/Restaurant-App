import { useEffect, useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Badge from 'components/ui/feedback/Badge';
import { formatDateTime } from 'lib/format/local-time';
import { useNotifications } from 'state/notifications/useNotifications';
import PollBlock from './PollBlock';

const KIND = { update: 'Update', message: 'Message', poll: 'Poll' } as const;

/** Full-screen list of every notification. Opening one marks it read for the whole restaurant. */
export default function NotificationReader({ initialId, onClose }: { initialId: number | null; onClose: () => void }) {
  const { items, unread, sender, markRead, markAllRead } = useNotifications();
  const [openId, setOpenId] = useState<number | null>(initialId);

  useEffect(() => {
    const item = items.find(i => i.id === openId);
    if (item && !item.read) void markRead([item.id]);
  }, [openId, items, markRead]);

  return (
    <Modal title="Notifications" className="max-w-xl" sheet showClose onClose={onClose}>
      <div className="flex items-center gap-3 mb-4 pr-10">
        <h3 className="font-bold text-white text-base">Notifications</h3>
        <span className="text-zinc-500 text-xs">From {sender}</span>
        {unread > 0 && <button type="button" className="ml-auto text-xs text-brand-400 hover:underline" onClick={() => { void markAllRead(); }}>Mark all read</button>}
      </div>
      {items.length === 0 && <p className="text-zinc-500 text-sm text-center py-10">Nothing here yet.</p>}
      <ul className="space-y-2">
        {items.map(i => (
          <li key={i.id} className={`rounded-xl border bg-surface-card overflow-hidden ${i.read ? 'border-surface-border' : 'border-brand-500/40'}`}>
            <button type="button" aria-expanded={openId === i.id} onClick={() => setOpenId(openId === i.id ? null : i.id)} className="w-full text-left px-4 py-3 flex items-start gap-3">
              <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${i.read ? 'bg-transparent' : 'bg-brand-500'}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 flex-wrap"><Badge tone={i.kind === 'poll' ? 'indigo' : 'brand'}>{KIND[i.kind]}</Badge><span className="text-white text-sm font-semibold">{i.title}</span></span>
                <span className="block text-zinc-500 text-[11px] mt-0.5">{formatDateTime(i.created_at)}</span>
              </span>
            </button>
            {openId === i.id && (
              <div className="px-4 pb-4 pl-9">
                {i.body && <p className="text-zinc-300 text-sm whitespace-pre-wrap leading-relaxed">{i.body}</p>}
                <PollBlock item={i} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
