import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import { ApiError } from 'api/errors';
import { helperStatus, sendBillJob } from 'api/restaurant/print.api';
import type { BillJob } from 'types/restaurant/bill-print';
import { useBillSend } from './useBillSend';

const mockBrowserPrint = jest.fn();
jest.mock('api/restaurant/orders.api', () => ({ billPrinted: jest.fn().mockResolvedValue({ copy: null, duplicate: false }) }));
jest.mock('api/restaurant/print.api', () => ({ helperStatus: jest.fn(), sendBillJob: jest.fn(), billJobStatus: jest.fn() }));
jest.mock('./useBillPrint', () => ({ useBillPrint: () => mockBrowserPrint }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const job: BillJob = { paper: '58mm', spec: null, data: null, classic: null };

function Button() {
  const send = useBillSend('7', 'Table 4');
  return <><button type="button" onClick={() => send.print(job, 'Table 4 · ₹105')}>Print Bill</button>{send.dialog && <ConfirmDialog {...send.dialog} />}</>;
}

beforeEach(() => { mockBrowserPrint.mockReset(); });

test('with a bill printer connected the waiter is asked first, and the bill is sent only after yes', async () => {
  jest.mocked(helperStatus).mockResolvedValue({ online: 1, bill: 1 });
  jest.mocked(sendBillJob).mockResolvedValue({ id: 9 });
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  expect(await screen.findByText('Table 4 · ₹105 is sent to the bill printer.')).toBeInTheDocument();
  expect(sendBillJob).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Print' }));
  await waitFor(() => expect(sendBillJob).toHaveBeenCalledWith(job));
  expect(mockBrowserPrint).not.toHaveBeenCalled();
});

test('saying no sends nothing', async () => {
  jest.mocked(helperStatus).mockResolvedValue({ online: 1, bill: 1 });
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  expect(sendBillJob).not.toHaveBeenCalled();
});

test('without a bill printer the browser prints, as before', async () => {
  jest.mocked(helperStatus).mockResolvedValue({ online: 1, bill: 0 });
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  await waitFor(() => expect(mockBrowserPrint).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('if the status cannot be read the browser prints', async () => {
  jest.mocked(helperStatus).mockRejectedValue(new ApiError(0, 'offline'));
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  await waitFor(() => expect(mockBrowserPrint).toHaveBeenCalledTimes(1));
});

test('if the bill printer went away after the question, the browser prints instead', async () => {
  jest.mocked(helperStatus).mockResolvedValue({ online: 1, bill: 1 });
  jest.mocked(sendBillJob).mockRejectedValue(new ApiError(409, 'No bill printer is connected.', 'no_bill_printer'));
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Print' }));
  await waitFor(() => expect(mockBrowserPrint).toHaveBeenCalledTimes(1));
});
