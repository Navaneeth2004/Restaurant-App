import type { BillEvent } from 'types/restaurant/orders';
import { eventSummary } from './bill-events';

const base: BillEvent = { id: 1, at: '2026-01-05T10:00:00Z', kind: 'edit', table_id: 'T1', table_label: 'Table 1', invoice_no: 7, by_name: 'Anu', approved_by: null, reason: null, detail: null };

test('an edit lists only the fields that changed, old then new', () => {
  const e: BillEvent = { ...base, detail: { before: { method: 'cash', amount_paid: 50, customer_name: null }, after: { method: 'upi', amount_paid: 50, customer_name: 'Ravi' } } };
  expect(eventSummary(e, '₹')).toBe('Payment: cash → upi · Customer: — → Ravi');
});

test('a cancel after printing names the items', () => {
  const e: BillEvent = { ...base, kind: 'cancel_after_print', detail: { items: [{ name: 'Alfaham', quantity: 2 }, { name: 'Cola', quantity: 1 }] } };
  expect(eventSummary(e, '₹')).toBe('2× Alfaham, 1× Cola');
});

test('a short payment shows what was paid of what was due', () => {
  expect(eventSummary({ ...base, kind: 'short_paid', detail: { paid: 1, total: 105 } }, '₹')).toMatch(/1\.00.*105\.00/);
});

test('an event without figures gives an empty line', () => {
  expect(eventSummary({ ...base, kind: 'edit', detail: null }, '₹')).toBe('');
});
