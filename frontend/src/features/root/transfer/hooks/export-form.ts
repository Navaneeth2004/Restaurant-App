import { toDateInput } from 'lib/format/local-time';

export interface ExportForm { password: string; passphrase: string; confirm: string; tenants: boolean; tickets: boolean; audit: boolean }
export const EMPTY_EXPORT: ExportForm = { password: '', passphrase: '', confirm: '', tenants: true, tickets: false, audit: false };
/** Mirror of the server's minimum. */
export const MIN_PASSPHRASE = 8;

/** The reason the export cannot start yet, or null (the server checks again). An empty passphrase means no encryption. */
export function exportProblem(f: ExportForm): string | null {
  if (!f.password) return 'Enter your root password.';
  if (f.passphrase !== '' && f.passphrase.length < MIN_PASSPHRASE) return `The passphrase needs at least ${MIN_PASSPHRASE} characters.`;
  if (f.passphrase !== f.confirm) return 'The two passphrases do not match.';
  return null;
}

export const exportFileName = (encrypted: boolean, now: Date = new Date()): string => `pos-export_${toDateInput(now)}.zip${encrypted ? '.enc' : ''}`;
