import type { PrintTicket, TicketKind } from 'types/restaurant/print';

export const KIND_LABEL: Record<TicketKind, string> = { new: 'NEW ORDER', added: 'ADD-ON', cancelled: 'CANCELLED', moved: 'TABLE CHANGE' };

/** The line under the table name that says what happened (empty for a plain order). */
export function ticketNote(t: PrintTicket): string {
  if (t.kind === 'cancelled') return 'STOP MAKING THESE';
  if (t.kind === 'added') return t.fired ? 'FIRED: START NOW' : 'ONLY THE NEW ITEMS';
  if (t.kind === 'moved') return `${t.mode === 'merge' ? 'MERGED' : 'MOVED'}: ${t.from ?? ''} > ${t.table}`;
  return '';
}

/** An example of each ticket, for the preview and the test print. */
export function sampleTicket(kind: TicketKind, now = new Date()): PrintTicket {
  const items = [{ name: 'Chicken Biryani', quantity: 2, note: 'less spicy' }, { name: 'Lime Soda', quantity: 1, note: '' }];
  const base = { kind, table: 'Table 4', parcel: false, at: now.toISOString(), items };
  if (kind === 'added') return { ...base, items: items.slice(1) };
  if (kind === 'moved') return { ...base, table: 'Table 6', from: 'Table 2', mode: 'transfer' };
  return base;
}
