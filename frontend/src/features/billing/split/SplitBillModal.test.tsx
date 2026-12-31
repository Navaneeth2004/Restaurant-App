import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { searchCustomers } from 'api/customers/customers.api';
import { splitCloseOrder } from 'api/restaurant/orders.api';
import type { Order } from 'types/restaurant/orders';
import SplitBillModal from './SplitBillModal';

jest.mock('api/restaurant/orders.api', () => ({ splitCloseOrder: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('api/customers/customers.api', () => ({ searchCustomers: jest.fn(), createCustomer: jest.fn() }));
jest.mock('api/access/staff.api', () => ({ checkApprover: jest.fn() }));
jest.mock('components/pin/PinModal', () => ({ __esModule: true, default: ({ onSuccess }: { onSuccess: (pin: string) => void }) => <button type="button" onClick={() => onSuccess('5826')}>Enter PIN</button> }));
jest.mock('state/settings/useSettings', () => ({ useSettings: () => ({ tax_percent: '5' }) }));

const order = { id: 'o1', table_id: 'T1', items: [
  { id: 11, menu_item_id: 1, name: 'Biryani', price: 200, quantity: 2, note: '' },
  { id: 12, menu_item_id: 2, name: 'Lassi', price: 60, quantity: 1, note: '' },
] } as unknown as Order;
const open = (onDone = jest.fn()) => render(<SplitBillModal orders={[order]} orderType="dine_in" sym="₹" onClose={jest.fn()} onDone={onDone} />);

beforeEach(() => { (splitCloseOrder as jest.Mock).mockResolvedValue({ parts: [{ order_id: 'a', invoice_no: 5, total: 263, payment_method: 'cash', bill: { total: 263 }, orders: [] }, { order_id: 'b', invoice_no: 6, total: 126, payment_method: 'upi', bill: { total: 126 }, orders: [] }] }); });

test('the bills cannot be closed until every item is shared out and each guest has something', () => {
  open();
  expect(screen.getByRole('button', { name: 'Close 2 bills' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'More Biryani for guest 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'More Biryani for guest 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'More Lassi for guest 2' }));
  expect(screen.getByRole('button', { name: 'Close 2 bills' })).toBeEnabled();
});

test('a guest cannot be given more of an item than there is', () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: 'More Lassi for guest 1' }));
  expect(screen.getByRole('button', { name: 'More Lassi for guest 2' })).toBeDisabled();
});

test('sharing evenly then closing sends each guest\'s items and how they pay, then shows the invoices', async () => {
  const onDone = jest.fn();
  open(onDone);
  fireEvent.click(screen.getByRole('button', { name: 'Share everything evenly' }));
  fireEvent.change(screen.getByLabelText('How guest 2 pays'), { target: { value: 'upi' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close 2 bills' }));
  await waitFor(() => expect(splitCloseOrder).toHaveBeenCalledWith('o1', [
    { lines: [{ item_id: 11, quantity: 1 }], payment_method: 'cash' },
    { lines: [{ item_id: 11, quantity: 1 }, { item_id: 12, quantity: 1 }], payment_method: 'upi' },
  ], ['o1'], 'dine_in', undefined));
  expect(await screen.findByText('2 bills closed')).toBeInTheDocument();
  expect(screen.getByText(/invoice 5/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(onDone).toHaveBeenCalled();
});

test('items that have no server id yet block the split', () => {
  const unsaved = { ...order, items: [{ menu_item_id: 1, name: 'Biryani', price: 200, quantity: 1, note: '' }] } as unknown as Order;
  render(<SplitBillModal orders={[unsaved]} orderType="dine_in" sym="₹" onClose={jest.fn()} onDone={jest.fn()} />);
  expect(screen.getByText(/not saved on the server yet/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close 2 bills' })).toBeDisabled();
});

test('a guest can put their bill on a customer\'s account: a customer is chosen, then an approver\'s PIN is asked before anything is closed', async () => {
  (searchCustomers as jest.Mock).mockResolvedValue([{ id: 9, name: 'Ravi Kumar', phone: '9876543210', balance: 0 }]);
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Share everything evenly' }));
  fireEvent.change(screen.getByLabelText('How guest 2 pays'), { target: { value: 'account' } });
  expect(screen.getByRole('button', { name: 'Close 2 bills' })).toBeDisabled();
  fireEvent.click(await screen.findByRole('button', { name: /Ravi Kumar/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Close 2 bills' }));
  expect(splitCloseOrder).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'Enter PIN' }));
  await waitFor(() => expect(splitCloseOrder).toHaveBeenCalledWith('o1', [
    { lines: [{ item_id: 11, quantity: 1 }], payment_method: 'cash' },
    { lines: [{ item_id: 11, quantity: 1 }, { item_id: 12, quantity: 1 }], payment_method: 'account', customer_id: 9 },
  ], ['o1'], 'dine_in', '5826'));
});
