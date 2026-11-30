import { request } from '../http';

/** Step 1 of closing: mails a 6-digit code to the OWNER's email. `email` is the masked address it went to. */
export const sendCloseCode = () => request<{ success: boolean; email: string }>('/auth/close-account/code', { method: 'POST', json: {} });

/** Closes THIS restaurant: needs the owner's password, an admin PIN and the emailed code. The data is kept; root can reopen the account. */
export const closeAccount = (password: string, pin: string, code: string) =>
  request<{ success: boolean; closed_at: string }>('/auth/close-account', { method: 'POST', json: { password, pin, code } });
