import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { closeShift, moveCash, openShift } from 'api/cash/shifts.api';
import type { Shift } from 'types/cash/shifts';
import ShiftDialog from './ShiftDialog';

jest.mock('api/cash/shifts.api', () => ({ openShift: jest.fn(), moveCash: jest.fn(), closeShift: jest.fn() }));
jest.mock('api/access/staff.api', () => ({ checkApprover: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('components/pin/PinModal', () => ({ __esModule: true, default: ({ onSuccess }: { onSuccess: (p: string) => void }) => <button onClick={() => onSuccess('2468')}>enter pin</button> }));

const running: Shift = {
  id: 1, opened_at: '2026-01-01T09:00:00Z', opened_by: 'Priya', opened_approved_by: 'Priya', opening_float: 500, closed_at: null, closed_by: null, closed_approved_by: null,
  cash_sales: null, paid_in: null, paid_out: null, khata_cash: null, cash_refunds: null, expected_cash: null, counted_cash: null, difference: null, note: null, moves: [],
};
const closed: Shift = { ...running, closed_at: '2026-01-01T18:00:00Z', expected_cash: 1200, counted_cash: 1180, difference: -20 };

beforeEach(() => {
  jest.mocked(openShift).mockResolvedValue(running);
  jest.mocked(moveCash).mockResolvedValue(running);
  jest.mocked(closeShift).mockResolvedValue(closed);
});

test('opening a shift takes the counted float, then an approval PIN, and sends nothing before it', async () => {
  const onChanged = jest.fn();
  render(<ShiftDialog shift={null} onClose={jest.fn()} onChanged={onChanged} />);
  const next = screen.getByRole('button', { name: 'Continue' });
  expect(next).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Cash in the drawer/), { target: { value: '500' } });
  fireEvent.click(next);
  expect(openShift).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(openShift).toHaveBeenCalledWith(500, '2468'));
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
});

test('cash out needs an amount and a reason', async () => {
  render(<ShiftDialog shift={running} onClose={jest.fn()} onChanged={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Cash in / out' }));
  const next = screen.getByRole('button', { name: 'Continue' });
  fireEvent.change(screen.getByLabelText(/^Amount/), { target: { value: '80' } });
  expect(next).toBeDisabled();
  fireEvent.change(screen.getByLabelText('What was it for?'), { target: { value: 'Ice for the bar' } });
  fireEvent.click(next);
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  await waitFor(() => expect(moveCash).toHaveBeenCalledWith({ kind: 'out', amount: 80, reason: 'Ice for the bar' }, '2468'));
});

test('closing shows what was expected, what was counted and the difference', async () => {
  render(<ShiftDialog shift={running} onClose={jest.fn()} onChanged={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Close shift' }));
  fireEvent.change(screen.getByLabelText(/Cash counted/), { target: { value: '1180' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'enter pin' }));
  expect(await screen.findByRole('dialog', { name: 'Shift closed' })).toBeInTheDocument();
  expect(closeShift).toHaveBeenCalledWith(1180, '', '2468');
  expect(screen.getByText('−₹20.00')).toBeInTheDocument();
  expect(screen.getByText('₹1200.00')).toBeInTheDocument();
  expect(screen.getByText('₹1180.00')).toBeInTheDocument();
});
