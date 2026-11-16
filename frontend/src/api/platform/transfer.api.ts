import { request, requestBlob } from '../http';
import type { ExportOptions, ImportResult } from 'types/office/transfer';

/** Root console export/import. Both re-check the root password on the server. */
export const exportAll = (o: ExportOptions) => requestBlob('/root/export', { scope: 'root', method: 'POST', json: o });
export const importAll = (form: FormData) => request<ImportResult>('/root/import', { scope: 'root', method: 'POST', form });
