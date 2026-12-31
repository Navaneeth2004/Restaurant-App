import { useState } from 'react';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useTimeouts } from 'hooks/time/useTimeouts';
import { useToast } from 'state/toast/useToast';
import { useReadyLink } from '../hooks/useReadyLink';

/** The link to put on a TV or tablet facing customers: parcel tokens move from Preparing to Ready when the kitchen is done. */
export default function ReadyScreenLink() {
  const { url, error, busy, renew } = useReadyLink();
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  const later = useTimeouts();
  const copy = async (): Promise<void> => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); setCopied(true); later(() => setCopied(false), 2000); }
    catch { toast('Could not copy. Select the link and copy it manually.', 'error'); }
  };
  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4 mt-4">
      <h4 className="text-zinc-400 text-xs font-semibold mb-1">Customer ready screen</h4>
      <p className="text-zinc-600 text-xs mb-3">Open this link on a TV or tablet where customers wait. Parcel tokens show as Preparing, then Ready when the kitchen finishes. It needs customer QR ordering to be on for your plan.</p>
      <ErrorNotice error={error} fallback="Could not get the link" />
      {url && (
        <div className="flex items-center gap-2">
          <code className="flex-1 text-zinc-300 text-[11px] break-all font-mono select-all">{url}</code>
          <button type="button" onClick={() => { void copy(); }} className="btn btn-sm flex-shrink-0">{copied ? 'Copied' : 'Copy'}</button>
          <button type="button" onClick={() => { void renew(); }} disabled={busy} className="btn btn-sm flex-shrink-0">New link</button>
        </div>
      )}
    </div>
  );
}
