import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listMenu } from 'api/restaurant/catalog.api';
import { addLateBill } from 'api/restaurant/orders.api';
import { listTables } from 'api/restaurant/tables.api';
import type { MenuItem } from 'types/restaurant/catalog';
import LateBillModal from './LateBillModal';

jest.mock('api/restaurant/catalog.api', () => ({ listMenu: jest.fn() }));
jest.mock('api/restaurant/tables.api', () => ({ listTables: jest.fn() }));
jest.mock('api/restaurant/orders.api', () => ({ addLateBill: jest.fn() }));
jest.mock('api/access/staff.api', () => ({ checkPin: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('components/pin/PinModal', () => ({ __esModule: true, default: ({ onSuccess }: { onSuccess: (p: string) => void }) => <button onClick={() => onSuccess('2468')}>enter pin</button> }));

const wings: MenuItem = { id: 1, name: 'Wings', description: '', price: 100, category_id: 1, category_name: 'Starters', image_path: null, available: 0 };

beforeEach(() => {
  (listMenu as jest.Mock).mockResolvedValue([wings]);
  (listTables as jest.Mock).mockResolvedValue([{ id: 'T1', label: 'Table 1' }, { id: 'P1', label: 'Parcel 1', is_parcel: 1 }]);
  (addLateBill as jest.Mock).mockReset();
  (addLateBill as jest.Mock).mockResolvedValue({ id: 'x', invoice_no: 9, total: 105 });
});

const fill = async (): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: 'One more Wings' }));
  fireEvent.change(screen.getByLabelText(/^Why was it missed/), { target: { value: 'Forgot to ring it' } });
};

test('an item that is switched off now can still be added, and is marked', async () => {
  render(<LateBillModal onClose={jest.fn()} onSaved={jest.fn()} />);
  expect(await screen.findByText('off now')).toBeInTheDocument();
});

test('a parcel needs no table and is sent without one', async () => {
  const onSaved = jest.fn();
  render(<LateBillModal onClose={jest.fn()} onSaved={onSaved} />);
  await fill();
  expect(screen.getByRole('button', { name: 'Add bill' })).toBeDisabled(); // dine-in needs a table
  fireEvent.click(screen.getByRole('radio', { name: 'Parcel' }));
  expect(screen.queryByLabelText('Table')).not.toBeInTheDocument();
  expect(screen.getByText(/needs no table/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add bill' }));
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(addLateBill).toHaveBeenCalled());
  const sent = (addLateBill as jest.Mock).mock.calls[0][0];
  expect(sent.order_type).toBe('parcel');
  expect(sent.table_id).toBeUndefined();
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
});

test('a split payment needs two amounts and sends them as parts', async () => {
  render(<LateBillModal onClose={jest.fn()} onSaved={jest.fn()} />);
  await fill();
  fireEvent.change(screen.getByLabelText('Table'), { target: { value: 'T1' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Split' }));
  expect(screen.getByRole('button', { name: 'Add bill' })).toBeDisabled();
  const amounts = screen.getAllByLabelText(/^Amount in/);
  fireEvent.change(amounts[0], { target: { value: '60' } });
  fireEvent.change(amounts[1], { target: { value: '45' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add bill' }));
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(addLateBill).toHaveBeenCalled());
  const sent = (addLateBill as jest.Mock).mock.calls[0][0];
  expect(sent.payment_method).toBe('split');
  expect(sent.payment_details).toEqual([{ method: 'cash', amount: 60 }, { method: 'upi', amount: 45 }]);
});

test('an item with portions is chosen in the picker and sent with the portion', async () => {
  const biryani: MenuItem = { ...wings, id: 2, name: 'Biryani', price: 120, available: 1, variants: [{ id: 7, name: 'Half', price: 120, portion_factor: 0.5, available: 1 }, { id: 8, name: 'Full', price: 200, portion_factor: 1, available: 1 }] };
  (listMenu as jest.Mock).mockResolvedValue([biryani]);
  render(<LateBillModal onClose={jest.fn()} onSaved={jest.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Choose Biryani' }));
  fireEvent.click(await screen.findByRole('radio', { name: /Full/ }));
  fireEvent.click(screen.getByRole('button', { name: /Add to order/ }));
  expect(await screen.findByRole('button', { name: 'Remove Biryani (Full)' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/^Why was it missed/), { target: { value: 'Forgot to ring it' } });
  fireEvent.change(screen.getByLabelText('Table'), { target: { value: 'T1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add bill' }));
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(addLateBill).toHaveBeenCalled());
  expect((addLateBill as jest.Mock).mock.calls[0][0].items).toEqual([expect.objectContaining({ menu_item_id: 2, variant_id: 8, price: 200, quantity: 1 })]);
});

