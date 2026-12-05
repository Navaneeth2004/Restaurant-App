import { useState } from 'react';
import { closeAccount, sendCloseCode } from 'api/access/account.api';
import { revenueReport } from 'api/office/export.api';
import { errorMessage, isApiError } from 'api/errors';
import { WINDOW_EVENTS } from 'config/events';
import { visitsCsv } from 'features/export/hooks/revenue/revenue-csv';
import { useBackupDownload } from 'features/backup/hooks/useBackup';
import { useBusy } from 'hooks/async/useBusy';
import { useCountdown } from 'hooks/time/useCountdown';
import { downloadBlob } from 'lib/browser/download';
import { todayStr } from 'lib/format/local-time';
import { addDays } from 'lib/reports/revenue-insights';
import { useSettings } from 'state/settings/useSettings';
import { useToast } from 'state/toast/useToast';
import { CLOSED_MESSAGE } from './close-account';

/** Mirror of the server's OTP_RESEND_MS: one code per minute (asking sooner is refused with 429). */
const RESEND_MS = 60_000;

/**
 * Closing the account: first the chance to keep a copy (backup, last 12 months of sales; the screen asks for the admin PIN
 * before each download), then owner password + admin PIN + the code mailed to the owner.
 */
export function useCloseAccount() {
  const backup = useBackupDownload();
  const sym = useSettings().currency_symbol || '₹';
  const toast = useToast();
  const [exporting, runExport] = useBusy();
  const [closing, runClose] = useBusy();
  const [sending, runSend] = useBusy();
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [resendAt, setResendAt] = useState<string | null>(null);
  const wait = useCountdown(resendAt);
  const holdResend = (ms: number): void => setResendAt(new Date(Date.now() + ms).toISOString());

  const downloadBackup = (): Promise<boolean> => backup.download();

  const downloadRevenue = (): Promise<void | undefined> => runExport(async () => {
    try {
      const to = todayStr();
      const from = addDays(to, -364);
      const report = await revenueReport({ from, to });
      downloadBlob(new Blob([visitsCsv(report, sym)], { type: 'text/csv;charset=utf-8' }), `Revenue_visits_${from}_to_${to}.csv`);
      toast('File downloaded', 'success');
    } catch (e) { toast(errorMessage(e, 'Could not create the file'), 'error'); }
  });

  /** Mails the code to the OWNER's email. The button waits out the server's one-minute gap instead of provoking a 429. */
  const sendCode = (): Promise<void | undefined> => runSend(async () => {
    setError('');
    try { setSentTo((await sendCloseCode()).email); holdResend(RESEND_MS); }
    catch (e) {
      if (isApiError(e) && e.retryAfter) holdResend(e.retryAfter * 1000);
      setError(errorMessage(e, 'Could not send the code.'));
    }
  });

  /** On success the device is told it lost its restaurant, so the app returns to the connect screen with the closed text. */
  const close = (password: string, pin: string, code: string): Promise<void | undefined> => runClose(async () => {
    setError('');
    try {
      await closeAccount(password, pin, code);
      window.dispatchEvent(new CustomEvent(WINDOW_EVENTS.deviceLost, { detail: { code: 'restaurant_suspended', message: CLOSED_MESSAGE } }));
    } catch (e) { setError(errorMessage(e, 'Could not close the account.')); }
  });

  return { downloadBackup, downloadRevenue, backupBusy: backup.busy, exporting, closing, sending, sentTo, wait, error, sendCode, close };
}
