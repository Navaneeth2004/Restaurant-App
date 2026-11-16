import { useCallback, useState } from 'react';
import { exportAll } from 'api/platform/transfer.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { downloadBlob } from 'lib/browser/download';
import { EMPTY_EXPORT, ExportForm, exportFileName, exportProblem } from './export-form';

/** The export form and its download. The root password is cleared after every attempt that reached the server. */
export function useExport() {
  const [form, setForm] = useState<ExportForm>(EMPTY_EXPORT);
  const { busy, run } = useToastAction();
  const patch = useCallback(<K extends keyof ExportForm>(key: K, value: ExportForm[K]) => setForm(f => ({ ...f, [key]: value })), []);

  const download = useCallback(() => run(async () => {
    try {
      const { password, passphrase, tenants, tickets, audit } = form;
      downloadBlob(await exportAll({ password, passphrase, tenants, tickets, audit }), exportFileName(passphrase !== ''));
    } finally { setForm(f => ({ ...f, password: '' })); }
  }, { success: 'Export downloaded. Keep it somewhere safe.', failure: 'Could not create the export' }), [run, form]);

  return { form, patch, problem: exportProblem(form), busy, download };
}
