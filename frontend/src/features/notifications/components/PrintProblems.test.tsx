import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { sampleTicket } from 'features/kitchen/print/ticket-text';
import type { PrintJob } from 'types/restaurant/print';
import PrintProblems from './PrintProblems';

const failed: PrintJob = { id: 9, kind: 'new', kitchen_id: null, status: 'failed', duplicate: false, error: 'No paper', created_at: new Date().toISOString(), printed_at: null, ticket: sampleTicket('new') };

test('shows nothing while every ticket printed', () => {
  const { container } = render(<PrintProblems problems={[]} printAgain={jest.fn()} />);
  expect(container).toBeEmptyDOMElement();
});

test('a ticket that did not print is listed, and printing it again asks first', async () => {
  const printAgain = jest.fn().mockResolvedValue(undefined);
  render(<PrintProblems problems={[failed]} printAgain={printAgain} />);
  expect(screen.getByText(/printer error/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Print again' }));
  expect(printAgain).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Print again' }).pop() as HTMLElement);
  await waitFor(() => expect(printAgain).toHaveBeenCalledWith(9));
});
