import { request } from 'api/http';
import type { Shift } from 'types/cash/shifts';

/** The shift that is open now, or null. */
export const getCurrentShift = (signal?: AbortSignal) => request<Shift | null>('/shifts/current', { signal });
/** The latest shifts, newest first (admin). */
export const listShifts = (signal?: AbortSignal) => request<Shift[]>('/shifts', { signal });
/** Each of these needs the PIN of an admin or a supervisor. */
export const openShift = (openingFloat: number, pin: string) => request<Shift>('/shifts/open', { method: 'POST', json: { opening_float: openingFloat, pin } });
export const moveCash = (m: { kind: 'in' | 'out'; amount: number; reason: string }, pin: string) => request<Shift>('/shifts/move', { method: 'POST', json: { ...m, pin } });
export const closeShift = (countedCash: number, note: string, pin: string) => request<Shift>('/shifts/close', { method: 'POST', json: { counted_cash: countedCash, note, pin } });
