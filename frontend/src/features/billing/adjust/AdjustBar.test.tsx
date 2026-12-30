import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { adjustBill } from 'api/restaurant/orders.api';
import type { BillQuote } from 'types/restaurant/orders';
import AdjustBar from './AdjustBar';

jest.mock('api/restaurant/orders.api', () => ({ adjustBill: jest.fn() }));
jest.mock('api/access/staff.api', () => ({ checkPin: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('components/pin/PinModal', () => ({ __esModule: true, default: ({ onSuccess }: { onSuccess: (p: string) => void }) => <button onClick={() => onSuccess('2468')}>enter pin</button> }));
const mockAdjust = adjustBill as jest.Mock;

const quote: BillQuote = {
  subtotal: 200, discount: 0, discount_info: null, charges: 0, charge_lines: [], taxable: 200, non_gst: 0, tax: 10, total: 210, comp: null, charges_waived: false, slabs: [],
};
const show = (q: BillQuote = quote, onChanged = jest.fn()) => render(<AdjustBar quote={q} orderId="o1" orderType="dine_in" sym="₹" hasCharges={q.charge_lines.length > 0} onChanged={onChanged} />);

beforeEach(() => { mockAdjust.mockReset(); mockAdjust.mockResolvedValue(quote); });

test('a discount needs a value and a reason, then the admin PIN, and nothing is sent before it', async () => {
  const onChanged = jest.fn();
  show(quote, onChanged);
  fireEvent.click(screen.getByRole('button', { name: 'Discount' }));
  const next = screen.getByRole('button', { name: 'Continue' });
  expect(next).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Percent off'), { target: { value: '10' } });
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Regular guest' } });
  expect(next).toBeEnabled();
  fireEvent.click(next);
  expect(mockAdjust).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(mockAdjust).toHaveBeenCalledWith('o1', { reason: 'Regular guest', discount: { type: 'percent', value: 10 }, pin: '2468', order_type: 'dine_in' });
});

test('a percent discount over 100 is refused before the PIN is asked', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Discount' }));
  fireEvent.change(screen.getByLabelText('Percent off'), { target: { value: '150' } });
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Regular guest' } });
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
});

test('making a bill complimentary asks why, and sends the category', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Complimentary' }));
  fireEvent.change(screen.getByLabelText('Why is it complimentary?'), { target: { value: 'staff_meal' } });
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Crew dinner' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(mockAdjust).toHaveBeenCalled());
  expect(mockAdjust.mock.calls[0][1]).toMatchObject({ complimentary: { category: 'staff_meal' }, reason: 'Crew dinner', pin: '2468' });
});

test('taking a discount back needs the PIN but no reason; charges can be waived and put back', async () => {
  show({ ...quote, discount: 20, discount_info: { type: 'percent', value: 10, reason: 'x', by: 'a' }, charge_lines: [{ label: 'Packing', type: 'fixed', value: 10, amount: 10 }] });
  expect(screen.getByRole('button', { name: 'Waive charges' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove discount' }));
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(mockAdjust).toHaveBeenCalled());
  expect(mockAdjust.mock.calls[0][1]).toMatchObject({ discount: null, reason: '', pin: '2468' });
});

test('after charges were waived they can be put back; a complimentary bill offers only to remove that', () => {
  const { unmount } = show({ ...quote, charges_waived: true });
  expect(screen.getByRole('button', { name: 'Put charges back' })).toBeInTheDocument();
  unmount();
  show({ ...quote, total: 0, comp: { category: 'owner', reason: 'r', by: 'a' } });
  expect(screen.getByRole('button', { name: 'Remove complimentary (Owner)' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Discount' })).not.toBeInTheDocument();
});
