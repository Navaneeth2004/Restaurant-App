import { useCallback, useState } from 'react';
import { importAll, previewImport } from 'api/platform/transfer.api';
import { useToastAction } from 'hooks/async/useToastAction';
import type { ImportPreview, ImportResult } from 'types/office/transfer';

/**
 * Picks an export file, shows what importing it would do (a read-only preview), then imports it.
 * Nothing is overwritten on the server: what exists already is skipped.
 */
export function useImport() {
  const [file, setFileState] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [password, setPassword] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const { busy, run } = useToastAction();

  const setFile = useCallback((f: File | null) => { setFileState(f); setResult(null); setPreview(null); }, []);
  const body = useCallback((): FormData | null => {
    if (!file) return null;
    const form = new FormData();
    form.append('file', file);
    form.append('password', password);
    form.append('passphrase', passphrase);
    return form;
  }, [file, password, passphrase]);

  /** Opens the review dialog at once; it fills in when the server has read the file. A failure closes it again. */
  const review = useCallback(async (): Promise<void> => {
    const form = body();
    if (!form) return;
    setResult(null); setPreview(null); setReviewing(true);
    const ok = await run(async () => { setPreview(await previewImport(form)); }, { failure: 'Could not read the file' });
    if (!ok) setReviewing(false);
  }, [body, run]);

  const cancel = useCallback(() => { setReviewing(false); setPreview(null); }, []);

  const start = useCallback(() => {
    const form = body();
    if (!form) return Promise.resolve(false);
    return run(async () => {
      try { setResult(await importAll(form)); } finally { setPassword(''); setReviewing(false); setPreview(null); }
    }, { success: 'Import finished.', failure: 'Import failed' });
  }, [body, run]);

  return { file, setFile, passphrase, setPassphrase, password, setPassword, result, reviewing, preview, busy, ready: file !== null && password !== '', review, cancel, start };
}
