import type { KotPaper, PrintTicket } from 'types/restaurant/print';
import { KIND_LABEL, ticketNote } from './ticket-text';

interface Props { ticket: PrintTicket; paper: KotPaper; duplicate?: boolean }

/** One kitchen ticket as it is printed: black on white, big table name, one line per item. The preview and the printer use this same piece. */
export default function KotTicket({ ticket, paper, duplicate = false }: Props) {
  const time = new Date(ticket.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const note = ticketNote(ticket);
  return (
    <div className="kot-ticket" data-paper={paper} data-kind={ticket.kind}>
      <p className="kot-banner">{KIND_LABEL[ticket.kind]}</p>
      {duplicate && <p className="kot-duplicate">*** DUPLICATE ***</p>}
      <p className="kot-table">{ticket.parcel ? `PARCEL ${ticket.table}` : ticket.table}</p>
      {note && <p className="kot-note">{note}</p>}
      <p className="kot-time">{time}</p>
      <ul className="kot-items">
        {ticket.items.map((it, i) => (
          <li key={i} className="kot-item">
            <span className="kot-qty">{it.quantity} x</span><span className="kot-name">{it.name}</span>
            {it.note !== '' && <span className="kot-item-note">** {it.note}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
