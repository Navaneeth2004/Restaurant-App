import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { creditInfo, issueCreditNote } from 'api/credit/credit-notes.api';
import type { CreditInfo } from 'types/credit/credit-notes';
import CreditNoteModal from './CreditNoteModal';

jest.mock('api/credit/credit-notes.api', () => ({ creditInfo: jest.fn(), issueCreditNote: jest.fn() }));
jest.mock('api/access/staff.api', () => ({ checkApprover: jest.fn() }));
jest.mock('components/pin/PinModal', () => ({ __esModule: true, default: ({ onSuccess }: { onSuccess: (pin: string) => void }) => <button type="button" onClick={() => onSuccess('5826')}>Enter PIN</button> }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const info: CreditInfo = {
  invoice_no: 7, credit_allowed: true, notes: [],
  items: [{ id: 11, name: 'Biryani', price: 200, quantity: 2, unit: null, addons: [], refunded: 0, left: 2 }, { id: 12, name: 'Lassi', price: 60, quantity: 1, unit: null, addons: [], refunded: 1, left: 0 }],
};
const open = () => render(<CreditNoteModal orderId="o1" sym="₹" onClose={jest.fn()} onIssued={jest.fn()} />);

beforeEach(() => { (creditInfo as jest.Mock).mockResolvedValue(info); (issueCreditNote as jest.Mock).mockResolvedValue({}); });

test('choose items and a reason, then an approver\'s PIN issues the note with exactly that', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'More Biryani' }));
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Cold food' } });
  fireEvent.change(screen.getByLabelText('The money was returned as'), { target: { value: 'upi' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Enter PIN' }));
  await waitFor(() => expect(issueCreditNote).toHaveBeenCalled());
  expect(issueCreditNote).toHaveBeenCalledWith('o1', { items: [{ item_id: 11, quantity: 1 }], reason: 'Cold food', refund_method: 'upi', pin: '5826' });
});

test('an item that was refunded already cannot be refunded again', async () => {
  open();
  expect(await screen.findByRole('button', { name: 'More Lassi' })).toBeDisabled();
  expect(screen.getByText(/all refunded already/)).toBeInTheDocument();
});

test('"Refund everything left" fills every line with what is left', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Refund everything left' }));
  expect(screen.getByText('Items before tax and any discount:', { exact: false })).toHaveTextContent('₹400.00');
});

test('a complimentary bill says it cannot have a credit note', async () => {
  (creditInfo as jest.Mock).mockResolvedValue({ ...info, credit_allowed: false });
  open();
  expect(await screen.findByText(/cannot have a credit note/)).toBeInTheDocument();
});
