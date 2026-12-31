import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError } from 'api/errors';
import { billPrinted } from 'api/restaurant/orders.api';
import { helperStatus } from 'api/restaurant/print.api';
import { listQueue, removeItem } from 'lib/offline/queue';
import type { BillJob } from 'types/restaurant/bill-print';
import { useBillSend } from './useBillSend';

const mockBrowserPrint = jest.fn();
jest.mock('api/restaurant/orders.api', () => ({ billPrinted: jest.fn() }));
jest.mock('api/restaurant/print.api', () => ({ helperStatus: jest.fn(), sendBillJob: jest.fn(), billJobStatus: jest.fn() }));
jest.mock('./useBillPrint', () => ({ useBillPrint: () => mockBrowserPrint }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const job: BillJob = { paper: '58mm', spec: null, data: null, classic: null };
function Button() {
  const send = useBillSend('o7', 'Table 4');
  return <button type="button" onClick={() => send.print(job, 'Table 4')}>Print Bill</button>;
}

beforeEach(() => { jest.mocked(helperStatus).mockResolvedValue({ online: 1, bill: 0 }); });
afterEach(async () => { for (const i of await listQueue()) await removeItem(i.id); });

test('a bill printed with no connection still prints, and the print is saved with its time to be reported later', async () => {
  jest.mocked(billPrinted).mockRejectedValue(new ApiError(0, 'No connection'));
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  await waitFor(() => expect(mockBrowserPrint).toHaveBeenCalledTimes(1));
  const saved = await listQueue();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toEqual(expect.objectContaining({ kind: 'print', orderId: 'o7', tableLabel: 'Table 4' }));
});

test('a print the server did record is not saved again', async () => {
  jest.mocked(billPrinted).mockResolvedValue({ copy: 1, duplicate: false });
  render(<Button />);
  fireEvent.click(screen.getByRole('button', { name: 'Print Bill' }));
  await waitFor(() => expect(mockBrowserPrint).toHaveBeenCalledTimes(1));
  expect(await listQueue()).toHaveLength(0);
});
