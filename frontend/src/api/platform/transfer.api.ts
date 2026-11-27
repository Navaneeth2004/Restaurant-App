import { request, requestBlob } from '../http';
import type { ExportOptions, ImportPreview, ImportResult } from 'types/office/transfer';

/** Root console export/import. All of them re-check the root password on the server. */
export const exportAll = (o: ExportOptions) => requestBlob('/root/export', { scope: 'root', method: 'POST', json: o });
/** What the import would add and keep. Read-only. */
export const previewImport = (form: FormData) => request<ImportPreview>('/root/import/preview', { scope: 'root', method: 'POST', form });
export const importAll = (form: FormData) => request<ImportResult>('/root/import', { scope: 'root', method: 'POST', form });
