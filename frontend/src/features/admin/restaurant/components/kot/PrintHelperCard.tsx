import { useCallback, useEffect, useState } from 'react';
import { createPairingCode } from 'api/access/devices.api';
import { errorMessage } from 'api/errors';
import { helperInstaller, helperStatus } from 'api/restaurant/print.api';
import { useAsync } from 'hooks/async/useAsync';
import { useCountdown } from 'hooks/time/useCountdown';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { useToast } from 'state/toast/useToast';
import type { PairingCode } from 'types/core/auth';
import PrintHelp from './PrintHelp';

const REFRESH_MS = 10_000;

/** The print helper: a small program on the printer's computer that prints the tickets silently. Here the admin sees if it is connected and makes the code to join it. */
export default function PrintHelperCard() {
  const { isOn } = useFeatures();
  return isOn(FEATURE.printHelper) ? <HelperOn /> : <HelperOff />;
}

/** The plan does not include the helper: nothing to download or join. */
function HelperOff() {
  return (
    <div className="rounded-xl border border-surface-border bg-surface-raised/40 p-3.5 space-y-2.5">
      <p className="text-sm font-semibold text-zinc-200">Print helper</p>
      <p className="text-[11px] text-zinc-500 leading-snug">The print helper is not part of your plan. Tickets print from the kitchen screen instead. Ask your provider to add it.</p>
      <PrintHelp />
    </div>
  );
}

function HelperOn() {
  const toast = useToast();
  const installer = useAsync(useCallback((s: AbortSignal) => helperInstaller(s), []));
  const status = useAsync(useCallback((s: AbortSignal) => helperStatus(s), []));
  const { reload } = status;
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  const [busy, setBusy] = useState(false);
  const left = useCountdown(pairing ? pairing.expires_at : null);
  useEffect(() => { const id = setInterval(reload, REFRESH_MS); return () => clearInterval(id); }, [reload]);

  const online = status.data?.online ?? 0;
  const make = async (): Promise<void> => {
    setBusy(true);
    try { setPairing(await createPairingCode('printer')); }
    catch (e) { toast(errorMessage(e, 'Could not make a code'), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="rounded-xl border border-surface-border bg-surface-raised/40 p-3.5 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-200">Print helper</p>
          <p className="text-[11px] text-zinc-500 flex items-start gap-1.5 leading-snug mt-0.5">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 mt-1 ${online > 0 ? 'bg-emerald-500' : 'bg-zinc-600'}`} aria-hidden="true" />
            <span>{online > 0 ? 'Connected. Tickets print by themselves, with no pop-up.' : 'Not connected. Tickets print from the kitchen screen instead.'}</span>
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
          {installer.data?.available
            ? <a className="btn text-xs text-center" href="/api/print-helper/download" download>Download the helper{installer.data.version ? ` (${installer.data.version})` : ''}</a>
            : <span className="text-[11px] text-zinc-600 self-center">{installer.data ? 'The installer is not on the server yet.' : ''}</span>}
          <button type="button" className="btn text-xs" disabled={busy} onClick={() => { void make(); }}>Get a code for a helper</button>
        </div>
      </div>
      {pairing && left > 0 && (
        <div className="rounded-lg border border-surface-border bg-surface-card p-3 text-xs text-zinc-400 leading-relaxed">
          <p>On the computer next to the printer, open the Print Helper and enter:</p>
          <p className="mt-1.5">Server address <span className="font-mono text-zinc-200">{window.location.origin}</span></p>
          <p>Code <span className="font-mono text-lg font-bold text-white tracking-widest">{pairing.code}</span> <span className="text-zinc-600">(works once, for {Math.ceil(left / 60)} more minute{left > 60 ? 's' : ''})</span></p>
        </div>
      )}
      <PrintHelp />
    </div>
  );
}
