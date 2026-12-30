import { fillFields, invoiceLabel } from './bill-doc';
import type { BillData } from './bill-doc';

const data: BillData = {
  name: 'Diner', address: '1 Road', phone: '123', logoUrl: '', footer: 'Thanks!', tableLabel: 'Table 4', dateStr: '1 Jan 2026', timeStr: '1:00 PM',
  invoiceNo: 42, customerName: 'Ravi', customerPhone: '', customerGstin: '', items: [], totals: { subtotal: 0, tax: 0, total: 0 }, sym: '₹', taxPercent: 5,
  details: { upiId: '', upiName: '', reviewUrl: '', socials: [], offerText: '', offerUntil: '', gstin: '', legalName: '', fssai: '' }, payAmount: null, token: null,
};

test('merge fields are filled and unknown words stay as typed', () => {
  expect(fillFields('{{restaurant}} · {{table}} · {{invoice}}', data)).toBe('Diner · Table 4 · INV-000042');
  expect(fillFields('{{footer}} {{nope}} {{toString}}', data)).toBe('Thanks! {{nope}} {{toString}}');
});

test('no invoice number yet: the label is empty, but the paper says it is a provisional bill', () => {
  expect(invoiceLabel(null)).toBe('');
  expect(fillFields('[{{invoice}}]', { ...data, invoiceNo: null })).toBe('[Provisional bill]');
});