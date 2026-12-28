/** `POST /backup/restore` answer: a sentence such as "Restored. 3 images restored. Everyone must log in again."; `warnings` lists what the backup could not bring back (for example a bill style this server does not have). */
export interface RestoreResult { success?: boolean; message?: string; images_restored?: number; warnings?: string[] }
