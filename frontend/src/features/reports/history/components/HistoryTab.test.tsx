import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getReportHistory } from 'api/office/reports.api';
import { REPORT_HISTORY_LIMIT } from 'config/constants';
import type { Order } from 'types/restaurant/orders';
import HistoryTab from './HistoryTab';

// a small page, so the "full page" test does not have to draw a thousand rows
jest.mock('config/constants', () => ({ ...jest.requireActual('config/constants'), REPORT_HISTORY_LIMIT: 30 }));
jest.mock('api/office/reports.api', () => ({ getReportHistory: jest.fn() }));
jest.mock('api/restaurant/orders.api', () => ({ deleteRecords: jest.fn(), updatePayment: jest.fn(), listVisitEvents: () => Promise.resolve([]) }));
const mockHistory = getReportHistory as jest.Mock;

const row = (id: string, o: Partial<Order> = {}): Order => ({ id, table_id: '3', session_id: 's1', status: 'closed', created_at: '2026-01-05T10:00:00Z', delivered_at: '2026-01-05T10:20:00Z',
  total: 100, items: [{ menu_item_id: 1, name: 'Wings', price: 100, quantity: 1, note: '' }], tax_percent_snapshot: 18, payment_method: 'cash', ...o });

beforeEach(() => mockHistory.mockReset());

test('rounds of one visit show as one visit, billed at the rate stored with it, and ask the server for the full limit', async () => {
  mockHistory.mockResolvedValue([row('a'), row('b', { created_at: '2026-01-05T11:00:00Z' })]);
  render(<HistoryTab />);
  expect(await screen.findByText('1 visit')).toBeInTheDocument();
  expect(screen.getAllByText('₹236.00')).toHaveLength(2);   // 200 + 18%: the total pill and the row
  expect(mockHistory).toHaveBeenCalledWith(expect.any(Object), expect.anything(), REPORT_HISTORY_LIMIT);
  fireEvent.click(screen.getByRole('button', { expanded: false }));
  expect(screen.getByText('Tax (18%)')).toBeInTheDocument();
  await screen.findByText(/Nothing has happened to this bill/);
});

test('a full page of rows offers older orders, asks from the oldest closing time, and adds only new ones', async () => {
  const full = Array.from({ length: REPORT_HISTORY_LIMIT }, (_, i) => row(`o${i}`, { session_id: `s${i}`, closed_at: `2026-01-05T10:${String(59 - (i % 60)).padStart(2, '0')}:00Z` }));
  mockHistory.mockResolvedValueOnce(full).mockResolvedValueOnce([full[REPORT_HISTORY_LIMIT - 1], row('old', { session_id: 'sold', closed_at: '2026-01-04T09:00:00Z' })]);
  render(<HistoryTab />);
  fireEvent.click(await screen.findByText('Load older', undefined, { timeout: 5000 })); // by text: a role query scans the whole page and is very slow here
  await waitFor(() => expect(mockHistory).toHaveBeenCalledTimes(2), { timeout: 5000 });
  expect(mockHistory.mock.calls[1][3]).toBe(full[REPORT_HISTORY_LIMIT - 1].closed_at);
  await waitFor(() => expect(screen.queryByText('Load older')).not.toBeInTheDocument(), { timeout: 5000 });
}, 20000);

test('search narrows the loaded visits without a new request', async () => {
  mockHistory.mockResolvedValue([row('a', { customer_name: 'Rahul' }), row('b', { session_id: 's2', customer_name: 'Meera' })]);
  render(<HistoryTab />);
  await screen.findByText('2 visits');
  fireEvent.change(screen.getByLabelText('Search visits'), { target: { value: 'meera' } });
  expect(await screen.findByText(/1 visit/)).toBeInTheDocument();
  expect(mockHistory).toHaveBeenCalledTimes(1);
});

test('an inverted range blocks Search and shows why', async () => {
  mockHistory.mockResolvedValue([]);
  render(<HistoryTab />);
  await waitFor(() => expect(mockHistory).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2000-01-01' } });
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
});
