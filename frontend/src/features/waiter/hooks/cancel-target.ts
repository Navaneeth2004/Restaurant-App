import { isApiError } from 'api/errors';
import { cancelWhy } from 'lib/orders/cancel-why';

/** What is waiting for an approval: one item of a round, or the whole round (`itemId` null), and why. */
export interface CancelTarget { orderId: string; itemId: number | null; why: string }

/** Once an order is not fresh, was served, or its bill was printed, the server wants an admin's or a supervisor's approval for a cancel. @returns the reason in words, or null when it is some other error */
export const approvalWhy = (e: unknown): string | null => (isApiError(e) && e.code === 'cancel_needs_approval' ? cancelWhy(e.extra.why) : null);
