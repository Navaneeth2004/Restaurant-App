import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { closeOrder, getBillQuote } from 'api/restaurant/orders.api';
import type { BillQuote, Order } from 'types/restaurant/orders';
import type { Table } from 'types/restaurant/tables';
import BillModal from './BillModal';

jest.mock('api/restaurant/orders.api', () => ({ closeOrder: jest.fn(), getBillQuote: jest.fn(), adjustBill: jest.fn() }));
jest.mock('api/restaurant/billstyles.api', () => ({ getCurrentBillStyle: jest.fn() }));
const mockClose = closeOrder as jest.Mock;
const mockQuote = getBillQuote as jest.Mock;
const quote: BillQuote = {
  subtotal: 20, discount: 0, discount_info: null, charges: 0, charge_lines: [], taxable: 20, non_gst: 0, tax: 1, total: 21, comp: null, charges_waived: false,
  slabs: [{ key: '5', rate: 5, mode: 'gst', items: 20, discount: 0, charge: 0, taxable: 20, cgst: 0.5, sgst: 0.5, tax: 1 }],
};

const table: Table = { id: '3', label: 'Table 3', seats: 4, status: 'waiting_bill', occupied_since: null };
const orders: Order[] = [{
  id: 'o1', table_id: '3', status: 'delivered', created_at: '2026-01-01T10:00:00Z', delivered_at: '2026-01-01T10:10:00Z', total: 20,
  items: [{ id: 1, menu_item_id: 1, name: 'Wings', price: 10, quantity: 2, note: '' }],
}];

beforeEach(() => { mockClose.mockReset(); mockClose.mockResolvedValue(undefined); mockQuote.mockReset(); mockQuote.mockResolvedValue(quote); });

test('paying without opening the Payment tab asks first, then closes once with the bill total', async () => {
  const onClosed = jest.fn();
  render(<BillModal orders={orders} table={table} onClose={jest.fn()} onClosed={onClosed} onQueued={jest.fn()} />);
  await screen.findByText('GST (5%)');
  fireEvent.click(screen.getByRole('button', { name: /Mark Paid/ }));
  expect(await screen.findByText('No payment method selected', { selector: 'h3' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mark paid (cash)' }));
  await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
  expect(mockClose).toHaveBeenCalledTimes(1);
  expect(mockClose).toHaveBeenCalledWith('o1', expect.objectContaining({ payment_method: 'cash', amount_paid: 21, order_type: 'dine_in' }));
});

test('a big shortfall needs confirmation and can be cancelled', async () => {
  render(<BillModal orders={orders} table={table} onClose={jest.fn()} onClosed={jest.fn()} onQueued={jest.fn()} />);
  await screen.findByText('GST (5%)');
  fireEvent.click(screen.getByRole('tab', { name: 'Payment' }));
  fireEvent.change(screen.getByLabelText('Amount paid'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: /Mark Paid/ }));
  expect(await screen.findByText(/less than the bill/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Go Back' }));
  expect(mockClose).not.toHaveBeenCalled();
});

test('the bill shows the discount, charges and each tax line the server worked out, and asks again when the order type changes', async () => {
  mockQuote.mockResolvedValue({
    ...quote, discount: 2, discount_info: { type: 'percent', value: 10, reason: 'Regular', by: 'Admin' }, charges: 1.8, tax: 0.99, total: 20.79,
    charge_lines: [{ label: 'Packing', type: 'fixed', value: 1.8, amount: 1.8 }],
  });
  render(<BillModal orders={orders} table={table} onClose={jest.fn()} onClosed={jest.fn()} onQueued={jest.fn()} />);
  expect(await screen.findByText('Discount (10%)')).toBeInTheDocument();
  expect(screen.getByText('Packing')).toBeInTheDocument();
  expect(screen.getAllByText('₹20.79').length).toBeGreaterThan(0);
  expect(mockQuote).toHaveBeenCalledWith('o1', 'dine_in', expect.anything());
  fireEvent.click(screen.getByRole('tab', { name: 'Payment' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Parcel' }));
  await waitFor(() => expect(mockQuote).toHaveBeenCalledWith('o1', 'parcel', expect.anything()));
});
