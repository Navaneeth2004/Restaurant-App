import { useCallback } from 'react';
import { exportBillStyles, importBillStylesZip } from 'api/office/export.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { downloadBlob } from 'lib/browser/download';
import { useToast } from 'state/toast/useToast';
import type { BillStylesImportResult } from 'types/office/export';

/** What an import did, in one sentence (a clash of names is not an error: the style just gets a number). */
export function summarizeStyleImport(r: BillStylesImportResult): string {
  const renamed = r.renamed ? ` (${r.renamed} renamed because the name was taken)` : '';
  const skipped = r.skipped.length ? `, ${r.skipped.length} skipped: ${r.skipped.join(' ')}` : '';
  return `${r.added} bill style${r.added === 1 ? '' : 's'} added${renamed}${skipped}`;
}

/** Download all the restaurant's bill styles as a zip, or add the styles of such a zip. */
export function useStyleTransfer(onImported: () => void) {
  const { busy, run } = useToastAction();
  const toast = useToast();

  const doExport = useCallback(() => run(async () => {
    downloadBlob(await exportBillStyles(), `bill_styles_${new Date().toISOString().slice(0, 10)}.zip`);
  }, { success: 'Bill styles exported', failure: 'Export failed' }), [run]);

  const doImport = useCallback((file: File) => run(async () => {
    const result = await importBillStylesZip(file);
    onImported();
    toast(summarizeStyleImport(result), result.added > 0 ? 'success' : 'error');
  }, { failure: 'Import failed — check the file' }), [run, toast, onImported]);

  return { busy, doExport, doImport };
}
