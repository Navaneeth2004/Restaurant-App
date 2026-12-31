import { useCallback, useState } from 'react';
import { importMenuSheet, previewMenuSheet } from 'api/office/export.api';
import { errorMessage } from 'api/errors';
import { useBusy } from 'hooks/async/useBusy';
import { useToast } from 'state/toast/useToast';
import type { SheetReport } from 'types/office/export';

/** Spreadsheet import in two steps: read the file and show what it would do, then (after a look) add the items. */
export function useSheetImport() {
  const [busy, run] = useBusy();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<SheetReport | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const check = useCallback((chosen: File) => run(async () => {
    setDone(null);
    try { setReport(await previewMenuSheet(chosen)); setFile(chosen); } catch (e) { toast(errorMessage(e, 'Could not read that file'), 'error'); }
  }), [run, toast]);

  const add = useCallback(() => run(async () => {
    if (!file) return;
    try {
      const r = await importMenuSheet(file);
      setDone(`Done — ${r.items_added} items added${r.categories_added ? `, ${r.categories_added} categories added` : ''}${r.skipped_count ? `, ${r.skipped_count} skipped` : ''}`);
      setReport(null); setFile(null);
      toast('Menu items added', 'success');
    } catch (e) { toast(errorMessage(e, 'Could not add the items'), 'error'); }
  }), [run, toast, file]);

  const cancel = useCallback(() => { setReport(null); setFile(null); }, []);
  return { busy, report, done, check, add, cancel };
}
