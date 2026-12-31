import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { receiveMoney } from 'api/customers/customers.api';
import type { Customer } from 'types/customers/customers';
import ReceiveModal from './ReceiveModal';

jest.mock('api/customers/customers.api', () => ({ receiveMoney: jest.fn() }));
jest.mock('api/access/staff.api', () => ({ checkApprover: jest.fn() }));
jest.mock('components/pin/PinModal', () => ({ __esModule: true, default: ({ onSuccess }: { onSuccess: (pin: string) => void }) => <button type="button" onClick={() => onSuccess('5826')}>Enter PIN</button> }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const customer: Customer = { id: 4, name: 'Ravi', phone: '9876543210', credit_limit: null, note: null, active: 1, balance: 300 };

test('the amount, how it was paid and an approver\'s PIN are sent together', async () => {
  const onDone = jest.fn();
  render(<ReceiveModal customer={customer} sym="₹" onClose={jest.fn()} onDone={onDone} />);
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Amount received'), { target: { value: '200' } });
  fireEvent.change(screen.getByLabelText('Paid by'), { target: { value: 'upi' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Enter PIN' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(receiveMoney).toHaveBeenCalledWith(4, { amount: 200, method: 'upi', note: undefined, pin: '5826' });
});

test('says what the customer owes', () => {
  render(<ReceiveModal customer={customer} sym="₹" onClose={jest.fn()} onDone={jest.fn()} />);
  expect(screen.getByText(/They owe ₹300\.00/)).toBeInTheDocument();
});
