import { useCallback, useState } from 'react';
import { importAll } from 'api/platform/transfer.api';
import { useToastAction } from 'hooks/async/useToastAction';
import type { ImportResult } from 'types/office/transfer';

/** Picks an export file and imports it. Nothing is overwritten on the server: what exists already is skipped. */
export function useImport() {
  const [file, setFileState] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [password, setPassword] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const { busy, run } = useToastAction();

  const setFile = useCallback((f: File | null) => { setFileState(f); setResult(null); }, []);
  const start = useCallback(() => {
    if (!file) return Promise.resolve(false);
    return run(async () => {
      const form = new FormData();
      form.append('file', file);
      form.append('password', password);
      form.append('passphrase', passphrase);
      try { setResult(await importAll(form)); } finally { setPassword(''); }
    }, { success: 'Import finished.', failure: 'Import failed' });
  }, [run, file, password, passphrase]);

  return { file, setFile, passphrase, setPassphrase, password, setPassword, result, busy, ready: file !== null && password !== '', start };
}
