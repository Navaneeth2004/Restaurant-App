import { render, screen } from '@testing-library/react';
import type { CreditNote } from 'types/credit/credit-notes';
import CreditNotePaper from './CreditNotePaper';

jest.mock('state/settings/useSettings', () => ({ useSettings: () => ({ restaurant_name: 'Spice Hut', address: '', phone: '', bill_footer: 'Thank you', logo_url: '' }) }));
jest.mock('features/billing/hooks/print/useBillPrint', () => ({ useBillPrint: () => jest.fn() }));

const note: CreditNote = {
  id: 1, note_no: 7, label: 'CN-000007', created_at: '2026-03-02T10:00:00Z', invoice_no: 41, invoice_at: '2026-03-01T12:00:00Z', reason: 'Cold food', refund_method: 'cash',
  by_name: 'Asha', approved_by: 'Owner', customer_gstin: null, lines: [{ item_id: 1, name: 'Dal', price: 100, quantity: 1, unit: null }],
  subtotal: 100, discount: 0, charges: 0, taxable: 100, non_gst: 0, cgst: 2.5, sgst: 2.5, tax: 5, total: 105, customer_name: null, table_label: 'T4',
};

test('prints the credit note with its number, the invoice it corrects, the tax taken back and the reason', () => {
  render(<CreditNotePaper note={note} sym="₹" onClose={jest.fn()} />);
  expect(screen.getAllByText('CN-000007').length).toBeGreaterThan(0);
  expect(screen.getByText(/Against invoice 41/)).toBeInTheDocument();
  expect(screen.getByText('CGST')).toBeInTheDocument();
  expect(screen.getByText(/Reason: Cold food/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /print/i })).toBeInTheDocument();
});

test('shows the round-off when the refund is a rounded amount', () => {
  render(<CreditNotePaper note={{ ...note, total: 105.4 }} sym="₹" onClose={jest.fn()} />);
  expect(screen.getByText('Round off')).toBeInTheDocument();
});
