import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Toggle from 'components/ui/base/Toggle';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import type { KotPaper, PrintJob } from 'types/restaurant/print';
import KotTicket from './KotTicket';
import { KIND_LABEL, sampleTicket } from './ticket-text';
import { usePrintEnabled } from './usePrintEnabled';
import { todaysJobs } from './ticket-days';
import { usePrintStation } from './usePrintStation';

const DOT: Record<PrintJob['status'], string> = { pending: 'bg-amber-400', claimed: 'bg-amber-400', printed: 'bg-emerald-500', failed: 'bg-red-500', reprinted: 'bg-zinc-500' };
const STATUS: Record<PrintJob['status'], string> = { pending: 'Waiting', claimed: 'Printing', printed: 'Printed', failed: 'Failed', reprinted: 'Printed again' };
const when = (iso: string): string => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const nameOf = (j: PrintJob): string => `${KIND_LABEL[j.kind]} · ${j.ticket.parcel ? 'Parcel ' : ''}${j.ticket.table}`;
const TEST_JOB = (kitchenId: number | null): PrintJob => ({
  id: 0, kind: 'new', kitchen_id: kitchenId, status: 'pending', duplicate: false, error: null, created_at: '', printed_at: null, ticket: sampleTicket('new'),
});

interface Props { kitchenId: number | null; paper: KotPaper; fullScreen: boolean }

/** The kitchen screen's printing panel: switch printing on for THIS device, see the latest tickets, print one again. */
export default function PrintStation({ kitchenId, paper, fullScreen }: Props) {
  const [enabled, toggle] = usePrintEnabled(kitchenId);
  const { jobs, error, current, printNow, reprint, helperOnline } = usePrintStation(enabled, kitchenId);
  const [again, setAgain] = useState<PrintJob | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const day = todaysJobs(jobs.recent);
  const list = showEarlier ? jobs.recent : day.shown;
  const shown = fullScreen ? list : list.slice(0, 3);
  const waiting = jobs.waiting.length;
  const status = helperOnline ? 'The print helper is printing the tickets' : !enabled ? 'Off on this device' : waiting > 0 ? `${waiting} waiting to print` : 'Ready: tickets print here as they arrive';

  return (
    <section className={`${fullScreen ? 'flex-1 overflow-y-auto' : 'flex-shrink-0 border-b border-surface-border'} px-4 py-3`} aria-label="Ticket printing">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-white text-sm leading-tight">Ticket printing</h3>
          <p className="text-[11px] text-zinc-500 truncate">{status}</p>
        </div>
        <button type="button" className="text-xs text-zinc-400 hover:text-white underline flex-shrink-0" onClick={() => { void printNow(TEST_JOB(kitchenId)); }}>Test print</button>
        <Toggle enabled={enabled} label="Print tickets on this device" onChange={toggle} />
      </div>
      {!enabled && !helperOnline && <p className="text-[11px] text-zinc-600 mt-2 leading-snug">Only for a kitchen without the print helper: switch this on at the screen next to its printer, and this screen prints this kitchen's tickets itself. It prints only while this kitchen is open here, and only one screen should do it for each kitchen.</p>}
      {error ? <div className="mt-3"><ErrorNotice error={error} fallback="Could not load the tickets" /></div> : null}
      {shown.length === 0 && !error && <p className="text-xs text-zinc-600 mt-4">{day.earlier > 0 ? 'No tickets today yet.' : 'No tickets yet. They appear here when orders are sent to this kitchen.'}</p>}
      <ul className="mt-3 divide-y divide-surface-border rounded-xl border border-surface-border bg-surface-card overflow-hidden">
        {shown.map(j => (
          <li key={j.id} className="flex items-center gap-3 px-3 py-2">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${DOT[j.status]}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-zinc-200 truncate">{nameOf(j)}{j.duplicate ? ' (copy)' : ''}</p>
              <p className="text-[11px] text-zinc-500 truncate" title={j.error ?? undefined}>{when(j.created_at)} · {STATUS[j.status]}{j.error ? `: ${j.error}` : ''}</p>
            </div>
            <button type="button" className="text-[11px] font-semibold text-brand-400 hover:underline flex-shrink-0" onClick={() => setAgain(j)}>Print again</button>
          </li>
        ))}
      </ul>
      {fullScreen && day.earlier > 0 && (
        <button type="button" className="mt-2 text-[11px] text-zinc-400 hover:text-white underline" onClick={() => setShowEarlier(v => !v)}>
          {showEarlier ? 'Show today only' : `Show earlier (${day.earlier})`}
        </button>
      )}
      {again && (
        <ConfirmDialog title="Print this ticket again?" confirmLabel="Print again"
          message={`${nameOf(again)} (${when(again.created_at)}) prints once more, marked DUPLICATE, so the kitchen knows it is a copy.`}
          onConfirm={() => { const id = again.id; setAgain(null); void reprint(id); }} onCancel={() => setAgain(null)} />
      )}
      {current && <div className="kot-print-area" data-paper={paper}><KotTicket ticket={current.ticket} paper={paper} duplicate={current.duplicate} /></div>}
    </section>
  );
}
