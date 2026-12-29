import { useState } from 'react';
import Icon from 'components/ui/base/Icon';
import Toggle from 'components/ui/base/Toggle';
import type { TicketKind, TicketRules } from 'types/restaurant/print';
import { ALERT_KINDS, AlertKind, AlertPrefs, TICKET_KINDS } from './alert-prefs';

export interface TicketAlerts { rules: TicketRules; onToggle: (kind: TicketKind) => void }
interface Props {
  prefs: AlertPrefs; onToggle: (kind: AlertKind) => void;
  /** Show the alerts of the kitchen screen (false when this kitchen only prints). */
  screen: boolean;
  /** The printed tickets of this kitchen, when it prints. */
  tickets: TicketAlerts | null;
}

interface Row { key: string; label: string; hint: string; on: boolean; toggle: () => void }

function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{title}</p>
      {rows.map(r => (
        <div key={r.key} className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-200">{r.label}</p>
            <p className="text-[10px] text-zinc-600 leading-snug mt-0.5">{r.hint}</p>
          </div>
          <Toggle enabled={r.on} label={`${title}: ${r.label}`} onChange={r.toggle} />
        </div>
      ))}
    </div>
  );
}

/**
 * A bar on the side of the kitchen screen that slides out to switch single alerts off: the cards and sounds of THIS screen, and which
 * tickets this kitchen's printer prints. Switching an alert off never changes the orders themselves.
 */
export default function AlertBar({ prefs, onToggle, screen, tickets }: Props) {
  const [open, setOpen] = useState(false);
  const screenRows: Row[] = ALERT_KINDS.map(a => ({ key: a.kind, label: a.label, hint: a.hint, on: prefs[a.kind], toggle: () => onToggle(a.kind) }));
  const ticketRows: Row[] = tickets ? TICKET_KINDS.map(t => ({ key: t.kind, label: t.label, hint: t.hint, on: tickets.rules[t.kind], toggle: () => tickets.onToggle(t.kind) })) : [];
  const muted = [...(screen ? screenRows : []), ...ticketRows].filter(r => !r.on).length;
  return (
    <aside className="flex-shrink-0 flex border-l border-surface-border bg-surface-card/50" aria-label="Kitchen alerts">
      <button type="button" aria-expanded={open} aria-controls="kitchen-alert-panel" onClick={() => setOpen(o => !o)}
        className="w-9 flex flex-col items-center gap-2 py-3 text-zinc-500 hover:text-white transition-colors">
        <Icon name="alert" className="w-4 h-4" />
        <span className="text-[10px] font-bold uppercase tracking-widest [writing-mode:vertical-rl]">Alerts{muted > 0 ? ` · ${muted} off` : ''}</span>
        <Icon name="chevron" className={`w-3 h-3 transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      {open && (
        <div id="kitchen-alert-panel" className="w-64 border-l border-surface-border p-3 space-y-5 overflow-y-auto">
          <p className="text-[11px] text-zinc-500 leading-relaxed">Switch off what this kitchen does not need. Orders and items always stay up to date.</p>
          {screen && <Group title="On this screen" rows={screenRows} />}
          {tickets && <Group title="Printed tickets" rows={ticketRows} />}
        </div>
      )}
    </aside>
  );
}
