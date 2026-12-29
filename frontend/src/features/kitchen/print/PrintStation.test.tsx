import { fireEvent, render, screen } from '@testing-library/react';
import type { PrintJob } from 'types/restaurant/print';
import PrintStation from './PrintStation';
import { sampleTicket } from './ticket-text';
import { usePrintStation } from './usePrintStation';

jest.mock('./usePrintStation');

const reprint = jest.fn();
const job: PrintJob = {
  id: 7, kind: 'new', kitchen_id: null, status: 'printed', duplicate: false, error: null,
  created_at: '2026-12-29T10:00:00.000Z', printed_at: '2026-12-29T10:00:05.000Z', ticket: sampleTicket('new'),
};

beforeEach(() => {
  reprint.mockReset();
  jest.mocked(usePrintStation).mockReturnValue({ jobs: { waiting: [], recent: [job] }, error: null, current: null, printNow: jest.fn(), reprint });
});

test('printing a ticket again asks first, and only prints after the answer is yes', () => {
  render(<PrintStation kitchenId={null} paper="58" fullScreen />);
  fireEvent.click(screen.getByRole('button', { name: 'Print again' }));
  expect(screen.getByText('Print this ticket again?')).toBeInTheDocument();
  expect(reprint).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Print again' }).pop() as HTMLElement);
  expect(reprint).toHaveBeenCalledWith(7);
});

test('cancelling the question prints nothing', () => {
  render(<PrintStation kitchenId={null} paper="58" fullScreen />);
  fireEvent.click(screen.getByRole('button', { name: 'Print again' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(reprint).not.toHaveBeenCalled();
  expect(screen.queryByText('Print this ticket again?')).toBeNull();
});

test('the panel explains how to print without a pop-up', () => {
  render(<PrintStation kitchenId={null} paper="58" fullScreen />);
  expect(screen.getByText('How to print without a pop-up window')).toBeInTheDocument();
});
