/** `POST /backup/restore` answer: a sentence such as "Restored. 3 images restored. Everyone must log in again.". */
/** `POST /backup/restore/preview` answer: the invoice numbers a restore would lose (none = null). */
export interface RestorePreview { invoices_lost: number; first: number | null; last: number | null }
export interface RestoreResult { success?: boolean; message?: string; images_restored?: number }
