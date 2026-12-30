import { useCallback } from 'react';
import { runServerBackup, serverBackups } from 'api/platform/root.api';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import { timeAgo } from 'lib/format/local-time';
import Badge from 'features/root/ui/Badge';

/** The server's own nightly copy of every database: when it last ran, a warning when it did not, and a copy on demand. */
export default function BackupCard() {
  const load = useCallback((s: AbortSignal) => serverBackups(s), []);
  const { data: b, error, reload } = useAsync(load);
  const { busy, run } = useToastAction();
  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Server backups</p>
        {b && <Badge tone={b.stale ? 'red' : 'green'}>{b.stale ? 'needs attention' : 'ok'}</Badge>}
      </div>
      <ErrorNotice error={error} onRetry={reload} fallback="Could not load the backups" />
      {b && (
        <>
          <p className="text-xs text-zinc-200">{b.at ? `Last copy ${timeAgo(b.at)} · ${b.size_mb} MB` : 'No copy has been taken yet.'}</p>
          <p className="text-xs text-zinc-500 mt-1">{b.count} kept (newest {b.keep}) in {b.dir}{b.auto ? '' : ' · nightly copies are switched off (BACKUP_AUTO=false)'}</p>
          {b.stale && <p className="text-xs text-red-400 mt-2">The newest copy is more than 36 hours old. Check the server log.</p>}
          <p className="text-xs text-zinc-600 mt-2">Photos are not in these copies. They sit on the same disk as the data: copy the folder off the server too.</p>
          <button type="button" className="btn btn-sm mt-3" disabled={busy} onClick={() => void run(async () => { await runServerBackup(); reload(); }, { success: 'Copy taken.', failure: 'Could not take a copy' })}>Take a copy now</button>
        </>
      )}
    </div>
  );
}
