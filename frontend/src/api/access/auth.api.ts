import { request } from '../http';
import type { DeviceStatus, OwnerLoginResponse, RegisterInput } from 'types/core/auth';

const pub = { scope: 'public' } as const;
const post = <T>(path: string, json: unknown) => request<T>(path, { ...pub, method: 'POST', json });

export const getDeviceStatus = (signal?: AbortSignal) =>
  request<DeviceStatus>('/auth/device/status', { ...pub, signal });

export const ownerLogin = (b: { email: string; password: string; restaurant_id?: string; device_name?: string }) =>
  post<OwnerLoginResponse>('/auth/owner/login', b);

/** Creates the account; nothing is linked until the emailed code is entered (see verifySignup). */
export const ownerRegister = (b: RegisterInput) => post<{ needs_verification: true; email: string }>('/auth/owner/register', b);
export const verifySignup = (b: { email: string; code: string; device_name?: string }) => post<{ linked: boolean }>('/auth/owner/verify', b);
export const resendSignupCode = (email: string) => post<{ success: boolean }>('/auth/owner/resend', { email });
export const forgotPassword = (email: string) => post<{ success: boolean }>('/auth/owner/forgot', { email });
export const resetPassword = (b: { email: string; code: string; password: string }) => post<{ success: boolean }>('/auth/owner/reset', b);

export const pairDevice = (b: { code: string; device_name?: string }) => post<{ linked: boolean }>('/auth/device/pair', b);

export const unlinkDevice = (pin: string) =>
  request<void>('/auth/device/unlink', { method: 'POST', json: { pin } });
