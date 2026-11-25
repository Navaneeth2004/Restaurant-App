import { useBusy } from 'hooks/async/useBusy';
import { pollPercent } from 'lib/notifications/notifications';
import { useAuth } from 'state/auth/useAuth';
import { useNotifications } from 'state/notifications/useNotifications';
import type { NotificationItem } from 'types/core/notifications';

/** The options of a poll. Only an admin votes (once per restaurant, changeable until it closes); results show after voting or when closed. */
export default function PollBlock({ item }: { item: NotificationItem }) {
  const { vote } = useNotifications();
  const { user } = useAuth();
  const [busy, run] = useBusy();
  const poll = item.poll;
  if (!poll) return null;

  const admin = user?.role === 'admin';
  const canVote = admin && !poll.closed;
  const total = poll.results ? poll.results.reduce((s, r) => s + r.votes, 0) : 0;
  const note = poll.closed ? 'This poll is closed.'
    : !admin ? 'Only an admin can vote.'
    : poll.my_vote === null ? 'Choose an option. You can change it until the poll closes.' : 'You can change your vote until the poll closes.';

  return (
    <div className="mt-3 space-y-2">
      {poll.options.map((label, i) => {
        const result = poll.results?.[i];
        const mine = poll.my_vote === i;
        return (
          <button key={label} type="button" aria-pressed={mine} disabled={!canVote || busy} onClick={() => { void run(() => vote(item.id, i)); }}
            className={`w-full text-left rounded-lg border px-3 py-2 transition-colors disabled:cursor-default ${mine ? 'border-brand-500/60 bg-brand-500/10' : 'border-surface-border bg-surface-raised'} ${canVote ? 'hover:border-brand-500/50' : ''}`}>
            <span className="flex justify-between gap-3 text-sm">
              <span className="text-white">{label}{mine ? ' ✓' : ''}</span>
              {result && <span className="font-mono text-zinc-400 text-xs">{result.votes} · {pollPercent(result.votes, total)}%</span>}
            </span>
            {result && <span className="block h-1 mt-1.5 rounded-full bg-surface-border overflow-hidden"><span className="block h-full rounded-full bg-brand-500" style={{ width: `${pollPercent(result.votes, total)}%` }} /></span>}
          </button>
        );
      })}
      <p className="text-zinc-500 text-[11px]">{note}</p>
    </div>
  );
}
