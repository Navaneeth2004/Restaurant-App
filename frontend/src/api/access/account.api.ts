import { request } from '../http';

/** Closes THIS restaurant: needs the owner's password and an admin PIN. The data is kept; root can reopen the account. */
export const closeAccount = (password: string, pin: string) =>
  request<{ success: boolean; closed_at: string }>('/auth/close-account', { method: 'POST', json: { password, pin } });
