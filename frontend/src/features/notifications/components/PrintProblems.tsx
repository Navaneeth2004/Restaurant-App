import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { KIND_LABEL } from 'features/kitchen/print/ticket-text';
import type { PrintJob } from 'types/restaurant/print';

const name = (j: PrintJob): string => `${KIND_LABEL[j.kind]} · ${j.ticket.parcel ? 'Parcel ' : ''}${j.ticket.table}`;
const ago = (iso: string): string => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? 'just now' : `${m} min ago`;
};
/** What "again" really does, so the waiter is never left wondering why nothing came out. */
function replyFor(j: PrintJob): string {
  if (j.status !== 'pending') return `${name(j)} goes to the kitchen printer once more, marked DUPLICATE.`;
  return j.printer_online === false
    ? `${name(j)} has not printed because no printer is connected for this kitchen. Start the print helper, or switch on Ticket printing on the kitchen screen next to the printer. It prints by itself as soon as one connects.`
    : `${name(j)} was never printed, so the printers are asked again. It is not marked DUPLICATE.`;
}
const why = (j: PrintJob): string => (j.status === 'failed' ? 'printer error' : j.printer_online === false ? 'no printer connected' : 'still waiting');
interface Props { problems: ReadonlyArray<PrintJob>; printAgain: (id: number) => Promise<void> }

/** In the bell: kitchen tickets that did not print, each with Print again (it asks first). Nothing at all while every ticket is fine. */
export default function PrintProblems({ problems, printAgain }: Props) {
  const confirm = useConfirmAction();
  if (problems.length === 0) return null;
  const ask = (j: PrintJob): void => confirm.ask({
    title: j.status === 'pending' ? 'Send this ticket to the printer again?' : 'Print this ticket again?',
    confirmLabel: j.status === 'pending' ? 'Send again' : 'Print again', failureText: 'Could not print it again',
    message: replyFor(j),
    action: () => printAgain(j.id),
  });
  return (
    <section aria-label="Tickets that did not print" className="border-b border-surface-border bg-red-500/5">
      <p className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-red-400">Not printed · {problems.length}</p>
      <ul className="max-h-48 overflow-y-auto">
        {problems.map(j => (
          <li key={j.id} className="px-4 py-2 flex items-center gap-3 border-t border-surface-border/60">
            <span className="min-w-0 flex-1">
              <span className="block text-white text-xs font-semibold truncate">{name(j)}</span>
              <span className="block text-zinc-500 text-[10px]">{ago(j.created_at)} · {why(j)}</span>
            </span>
            <button type="button" className="text-[11px] font-semibold text-brand-400 hover:underline flex-shrink-0" onClick={() => ask(j)}>Print again</button>
          </li>
        ))}
      </ul>
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
    </section>
  );
}
