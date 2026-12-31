import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getInvoiceNumbers, setInvoiceNext } from 'api/restaurant/settings.api';
import InvoiceSection from './InvoiceSection';

jest.mock('api/restaurant/settings.api', () => ({ getInvoiceNumbers: jest.fn(), setInvoiceNext: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

beforeEach(() => { (getInvoiceNumbers as jest.Mock).mockResolvedValue({ last: 120, next: 121 }); (setInvoiceNext as jest.Mock).mockResolvedValue({ last: 1042, next: 1043 }); });

test('shows where numbering stands and only allows a higher number', async () => {
  render(<InvoiceSection />);
  expect(await screen.findByText(/The last invoice issued is 120/)).toBeInTheDocument();
  const set = screen.getByRole('button', { name: 'Set number' });
  expect(set).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Next invoice number'), { target: { value: '100' } });
  expect(set).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Next invoice number'), { target: { value: '1043' } });
  expect(set).toBeEnabled();
  fireEvent.click(set);
  await waitFor(() => expect(setInvoiceNext).toHaveBeenCalledWith(1043));
});
