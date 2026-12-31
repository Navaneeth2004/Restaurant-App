import { fireEvent, render, screen } from '@testing-library/react';
import { searchCustomers } from 'api/customers/customers.api';
import type { Customer } from 'types/customers/customers';
import AccountPanel from './AccountPanel';

jest.mock('api/customers/customers.api', () => ({ searchCustomers: jest.fn(), createCustomer: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const ravi: Customer = { id: 4, name: 'Ravi', phone: '9876543210', credit_limit: null, note: null, active: 1, balance: 120 };
const props = { customer: null, received: '', total: 500, sym: '₹', onCustomer: jest.fn(), onReceived: jest.fn() };

beforeEach(() => { (searchCustomers as jest.Mock).mockResolvedValue([ravi]); });

test('choosing a found customer hands them over', async () => {
  const onCustomer = jest.fn();
  render(<AccountPanel {...props} onCustomer={onCustomer} />);
  fireEvent.click(await screen.findByRole('button', { name: /Ravi/ }));
  expect(onCustomer).toHaveBeenCalledWith(ravi);
});

test('shows how much goes on the account after what is paid now', () => {
  render(<AccountPanel {...props} customer={ravi} received="150" />);
  expect(screen.getByText('₹350.00')).toBeInTheDocument();
  expect(screen.getByText('Goes on Ravi\'s account')).toBeInTheDocument();
});

test('paying more than the bill warns to use another method', () => {
  render(<AccountPanel {...props} customer={ravi} received="600" />);
  expect(screen.getByText(/Use Cash or another method/)).toBeInTheDocument();
});
