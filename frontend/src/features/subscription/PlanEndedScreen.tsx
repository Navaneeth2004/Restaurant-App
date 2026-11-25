import { useState } from 'react';
import { submitBugReport } from 'api/office/support.api';
import { errorMessage } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { formatDate } from 'lib/format/local-time';
import { collectDiagnostics } from 'lib/support/diagnostics';
import { rememberDismissed, wasDismissed } from 'lib/subscription/plan-ended';
import { useAuth } from 'state/auth/useAuth';
import { useDevice } from 'state/device/useDevice';
import { useToast } from 'state/toast/useToast';

/** Full-screen notice after login once the plan has ended: contact details, "Request extension" (a ticket), or carry on read-only. */
export default function PlanEndedScreen() {
  const { status } = useDevice();
  const { user } = useAuth();
  const toast = useToast();
  const ended = status?.plan_ended;
  const [dismissed, setDismissed] = useState(() => (ended ? wasDismissed(ended.ended_at) : false));
  const [sent, setSent] = useState(false);
  const [busy, run] = useBusy();
  if (!ended || dismissed) return null;
  const day = formatDate(ended.ended_at);

  const request = (): void => {
    void run(async () => {
      try {
        await submitBugReport({
          title: 'Plan extension request', description: `Please extend our plan. It ended on ${day}.`, steps: [], severity: 'medium',
          category: 'subscription', diagnostics: collectDiagnostics(user, 'plan-ended'), screenshot: null,
        });
        setSent(true);
      } catch (e) { toast(errorMessage(e, 'Could not send the request'), 'error'); }
    });
  };
  const carryOn = (): void => { rememberDismissed(ended.ended_at); setDismissed(true); };

  return (
    <div role="dialog" aria-modal="true" aria-label="Plan ended" className="fixed inset-0 z-[100] bg-surface flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center">
        <h2 className="text-white font-bold text-2xl mb-3">Your plan ended on {day}</h2>
        <p className="text-zinc-400 text-sm leading-relaxed">The app is read-only now. You can look at everything and download your data, but nothing can be changed until the plan is extended.</p>
        {ended.contact && <p className="text-zinc-300 text-sm mt-4">Contact: <span className="font-semibold text-white select-all">{ended.contact}</span></p>}
        {sent && <p role="status" className="text-emerald-400 text-sm mt-4">Request sent. Support will get back to you.</p>}
        <div className="flex flex-col gap-2.5 mt-6">
          <button type="button" className="btn btn-brand py-3" disabled={busy || sent} onClick={request}>Request extension</button>
          <button type="button" className="btn py-3" onClick={carryOn}>Continue in read-only mode</button>
        </div>
      </div>
    </div>
  );
}
