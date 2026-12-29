import { STORAGE } from 'config/storage-keys';
import type { TicketKind } from 'types/restaurant/print';

/**
 * Which kitchen alerts this screen shows. It only decides what is SHOWN or HEARD: orders, items, cancellations and table
 * moves are always applied to the screen's data, so switching an alert off never changes what the kitchen has to cook.
 */
export type AlertKind = 'newOrder' | 'additions' | 'cancellations' | 'moves';
export type AlertPrefs = Record<AlertKind, boolean>;

export const ALERT_KINDS: ReadonlyArray<{ kind: AlertKind; label: string; hint: string }> = [
  { kind: 'newOrder', label: 'New order sound', hint: 'The chime when a new order arrives. The order card always shows.' },
  { kind: 'additions', label: 'Added items', hint: 'The highlighted "added items" card and its chime. The items stay on the order.' },
  { kind: 'cancellations', label: 'Cancelled items', hint: 'The red "stop making" card and its sound. Cancelled items still leave the order.' },
  { kind: 'moves', label: 'Table moves', hint: 'The blue card when guests move or merge tables. The table on the order still changes.' },
];

/** The same four things as printed tickets: what this kitchen's printer is told about. */
export const TICKET_KINDS: ReadonlyArray<{ kind: TicketKind; label: string; hint: string }> = [
  { kind: 'new', label: 'New orders', hint: 'A ticket for every order sent to this kitchen.' },
  { kind: 'added', label: 'Added items', hint: 'An ADD-ON ticket with only the new items.' },
  { kind: 'cancelled', label: 'Cancelled items', hint: 'A CANCELLED ticket so the kitchen stops making them.' },
  { kind: 'moved', label: 'Table changes', hint: 'A ticket when guests move or merge tables.' },
];

export const ALL_ON: AlertPrefs = { newOrder: true, additions: true, cancellations: true, moves: true };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function loadAlertPrefs(): AlertPrefs {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE.kitchenAlerts) ?? 'null');
    if (!isRecord(raw)) return ALL_ON;
    return { newOrder: raw.newOrder !== false, additions: raw.additions !== false, cancellations: raw.cancellations !== false, moves: raw.moves !== false };
  } catch { return ALL_ON; }
}

export function saveAlertPrefs(prefs: AlertPrefs): void {
  try { localStorage.setItem(STORAGE.kitchenAlerts, JSON.stringify(prefs)); } catch { /* storage unavailable: the choice lasts until the page is reloaded */ }
}
