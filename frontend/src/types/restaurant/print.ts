export type TicketKind = 'new' | 'added' | 'cancelled' | 'moved';
export type KotPaper = '58' | '80';

/** true = this kind of ticket is printed for the kitchen */
export type TicketRules = Record<TicketKind, boolean>;

export interface TicketLine { name: string; quantity: number; note: string }
export interface PrintTicket {
  kind: TicketKind; table: string; parcel: boolean; at: string; items: TicketLine[];
  /** moved tickets: the table the guests left, and whether the visit moved ('transfer') or joined another ('merge') */
  from?: string; mode?: 'transfer' | 'merge';
}
export interface PrintJob {
  id: number; kind: TicketKind; kitchen_id: number | null; status: 'pending' | 'claimed' | 'printed' | 'failed';
  duplicate: boolean; error: string | null; created_at: string; printed_at: string | null; ticket: PrintTicket;
}
export interface PrintJobs { waiting: PrintJob[]; recent: PrintJob[] }
