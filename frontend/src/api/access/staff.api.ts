import { request } from '../http';
import type { Role } from 'config/constants';
import type { Staff, StaffLoginResponse } from 'types/core/auth';

export const verifyPin = (pin: string, currentSessionToken?: string | null) =>
  request<StaffLoginResponse>('/staff/verify', { method: 'POST', json: { pin, currentSessionToken: currentSessionToken ?? undefined } });

/** A device joined with a pairing code makes its own account (name + PIN) and is signed in at once. */
export const setupStaff = (b: { name: string; pin: string }) =>
  request<StaffLoginResponse>('/staff/setup', { method: 'POST', json: b });

export const checkPin = async (pin: string): Promise<boolean> =>
  (await request<{ valid: boolean }>('/staff/check-pin', { method: 'POST', json: { pin } })).valid === true;

/** Is this the PIN of an admin or a supervisor (someone who may approve a cancel, a discount ...)? What each may approve is checked by the server when it is used. */
export const checkApprover = async (pin: string): Promise<boolean> =>
  (await request<{ valid: boolean }>('/staff/check-approver', { method: 'POST', json: { pin } })).valid === true;

/** POST with a body: the session token must never appear in a URL (it would end up in server logs). */
export const validateSession = (staffId: number, sessionToken: string, signal?: AbortSignal) =>
  request<{ valid: boolean }>('/staff/session/validate', { method: 'POST', json: { staffId, sessionToken }, signal });

export const logoutStaff = (staffId: number, sessionToken: string) =>
  request<void>('/staff/logout', { method: 'POST', json: { staffId, sessionToken } });

export const listStaff = (signal?: AbortSignal) => request<Staff[]>('/staff', { signal });
/** Adding a person and changing a PIN need an admin PIN typed right now (`admin_pin`); the server checks it. */
export const createStaff = (b: { name: string; pin: string; role: Role; admin_pin: string }) =>
  request<Staff>('/staff', { method: 'POST', json: b });
export const changeStaffPin = (id: number, pin: string, adminPin: string) =>
  request<void>(`/staff/${id}`, { method: 'PUT', json: { pin, admin_pin: adminPin } });
export const deleteStaff = (id: number) => request<void>(`/staff/${id}`, { method: 'DELETE' });
