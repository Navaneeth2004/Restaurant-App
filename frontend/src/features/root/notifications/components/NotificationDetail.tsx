import { useCallback } from 'react';
import { closePoll, getNotification } from 'api/platform/notifications.api';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useAsync } from 'hooks/async/useAsync';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { formatDateTime } from 'lib/format/local-time';
import { pollPercent } from 'lib/notifications/notifications';
import { KV, Section } from '../../ui/Layout';

/** One sent notification: audience, how many read it, live poll counts and who voted what. */
export default function NotificationDetail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const load = useCallback((s: AbortSignal) => getNotification(id, s), [id]);
  const { data: d, error, reload } = useAsync(load);
  const { ask, dialog } = useConfirmAction();
  const total = d?.poll ? d.poll.counts.reduce((s, c) => s + c.votes, 0) : 0;

  return (
    <Modal title={d?.title ?? 'Notification'} className="max-w-xl" sheet showClose onClose={onClose}>
      {dialog && <ConfirmDialog {...dialog} />}
      {!d ? (error ? <ErrorNotice error={error} onRetry={reload} fallback="Could not load the notification" /> : <PageSpinner />) : (
        <div className="space-y-4">
          <div className="pr-10"><h3 className="font-bold text-white text-base">{d.title}</h3><p className="text-zinc-500 text-xs mt-0.5">{formatDateTime(d.created_at)}</p></div>
          {d.body && <p className="text-zinc-300 text-sm whitespace-pre-wrap">{d.body}</p>}
          <KV rows={[['Audience', d.audience], ['Reaches', `${d.recipients} restaurant${d.recipients === 1 ? '' : 's'}`], ['Read by', `${d.read_count}`], ['Full-screen', d.popup ? 'yes' : 'no']]} />
          {d.poll && (
            <Section title={d.poll.closed ? 'Poll results (closed)' : 'Poll results (live)'}>
              <ul className="space-y-2">{d.poll.counts.map(c => (
                <li key={c.label}><div className="flex justify-between text-xs mb-1"><span className="text-zinc-200">{c.label}</span><span className="font-mono text-zinc-400">{c.votes} · {pollPercent(c.votes, total)}%</span></div>
                  <div className="h-1.5 rounded-full bg-surface-border overflow-hidden"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pollPercent(c.votes, total)}%` }} /></div></li>
              ))}</ul>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mt-4 mb-1.5">Who voted what</p>
              {(d.poll.voters ?? []).length === 0 ? <p className="text-zinc-600 text-xs">No votes yet.</p> : (
                <table className="w-full text-xs"><tbody>{(d.poll.voters ?? []).map(v => (
                  <tr key={`${v.restaurant}|${v.at}`} className="border-t border-surface-border/50"><td className="py-1.5 text-zinc-200">{v.restaurant}</td><td className="py-1.5 text-brand-400">{v.option}</td><td className="py-1.5 text-zinc-500 text-right">{v.voted_by ?? '—'}</td></tr>
                ))}</tbody></table>
              )}
              {!d.poll.closed && <button type="button" className="btn btn-sm btn-danger mt-4" onClick={() => ask({ title: 'Close this poll?', message: 'Restaurants can no longer vote or change their vote, and everyone sees the results.', confirmLabel: 'Close poll', danger: true, action: async () => { await closePoll(id); reload(); onChanged(); } })}>Close poll</button>}
            </Section>
          )}
        </div>
      )}
    </Modal>
  );
}
