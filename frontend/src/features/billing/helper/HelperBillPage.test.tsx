import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError } from 'api/errors';
import { getHelperBill } from 'api/restaurant/print.api';
import type { BillJob } from 'types/restaurant/bill-print';
import HelperBillPage from './HelperBillPage';

jest.mock('api/restaurant/print.api', () => ({ getHelperBill: jest.fn() }));

const classic: BillJob = {
  paper: '58mm', spec: null, data: null,
  classic: {
    header: { name: 'Subash Cafe', address: '', phone: '', logoUrl: null, tableLabel: 'Table 4', dateStr: '29 Dec 2026', timeStr: '10:00' },
    items: [{ name: 'Wings', price: 10, quantity: 2, note: '' }] as never, totals: { subtotal: 20, tax: 1, total: 21 }, sym: '₹', taxPercent: 5, footer: 'Thank you',
  },
};
const page = () => render(<MemoryRouter initialEntries={['/helper-print/7']}><Routes><Route path="/helper-print/:id" element={<HelperBillPage />} /></Routes></MemoryRouter>);

afterEach(() => { delete document.documentElement.dataset.billReady; delete document.documentElement.dataset.billError; });

test('it draws the standard bill and tells the helper it is ready', async () => {
  jest.mocked(getHelperBill).mockResolvedValue(classic);
  page();
  expect(await screen.findByText('Subash Cafe')).toBeInTheDocument();
  expect(screen.getByText('Wings')).toBeInTheDocument();
  await waitFor(() => expect(document.documentElement.dataset.billReady).toBe('1'));
  expect(document.documentElement.classList.contains('bill-printing')).toBe(true);
});

test('when the bill cannot be loaded it says so on the page for the helper', async () => {
  jest.mocked(getHelperBill).mockRejectedValue(new ApiError(404, 'Bill not found'));
  page();
  await waitFor(() => expect(document.documentElement.dataset.billError).toBeTruthy());
  expect(document.documentElement.dataset.billReady).toBeUndefined();
});
