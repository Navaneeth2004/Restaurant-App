export type TicketKind = 'new' | 'added' | 'cancelled' | 'moved';
export type KotPaper = '58' | '80';

/** true = this kind of ticket is printed for the kitchen */
export type TicketRules = Record<TicketKind, boolean>;

export interface TicketLine { name: string; quantity: number; note: string }
export interface PrintTicket {
  kind: TicketKind; table: string; parcel: boolean; at: string; items: TicketLine[];
  /** true on the ticket of lines that were held and have just been fired: start them now. */
  fired?: boolean;
  /** moved tickets: the table the guests left, and whether the visit moved ('transfer') or joined another ('merge') */
  from?: string; mode?: 'transfer' | 'merge';
  /** the table (or parcel) id the ticket is about */
  table_id?: string | number;
}
export interface PrintJob {
  id: number; kind: TicketKind; kitchen_id: number | null; status: 'pending' | 'claimed' | 'printed' | 'failed' | 'reprinted';
  duplicate: boolean; error: string | null; created_at: string; printed_at: string | null; ticket: PrintTicket;
  /** Only on the waiter's list of tickets that did not print: is a print helper or a printing kitchen screen connected for this kitchen? */
  printer_online?: boolean;
}
/** helper_online: a print helper is taking the tickets, so a kitchen screen must not print them too */
export interface PrintJobs { waiting: PrintJob[]; recent: PrintJob[]; helper_online?: boolean }
