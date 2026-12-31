import { queueLoss, queueSummary } from 'features/offline/queue-text';
import type { QueueItem } from 'lib/offline/queue';

const base = { id: 'x', tableLabel: 'Table 1', createdAt: 1, status: 'pending', attempts: 0 } as const;
const pay: QueueItem = { ...base, kind: 'close', orderId: 'o', tableId: 'T1', orderIds: ['o'], payment: { payment_method: 'upi' }, total: 250, paidAt: '2026-01-01T10:00:00Z' };
const printed: QueueItem = { ...base, kind: 'print', orderId: 'o', at: '2026-01-01T10:00:00Z' };

test('a saved payment says how much and how it was paid', () => {
  expect(queueSummary(pay, '₹')).toMatch(/250.*upi/);
});

test('throwing a payment away says the table is still open', () => {
  expect(queueLoss(pay)).toMatch(/still open/);
});

test('throwing a print away says a cancel will stay free', () => {
  expect(queueSummary(printed, '₹')).toMatch(/printed/);
  expect(queueLoss(printed)).toMatch(/free/);
});
