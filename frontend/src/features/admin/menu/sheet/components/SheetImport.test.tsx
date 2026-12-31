import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { importMenuSheet, previewMenuSheet } from 'api/office/export.api';
import type { SheetImportResult, SheetReport } from 'types/office/export';
import SheetImport from './SheetImport';

jest.mock('api/office/export.api', () => ({ previewMenuSheet: jest.fn(), importMenuSheet: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('state/admin-lock/useAdminLock', () => ({ useAdminLock: () => ({ config: { enabled: false }, requirePin: (go: () => void) => go() }) }));

const report: SheetReport = {
  items_to_add: 2, new_categories: ['Sweets'], skipped_count: 1, warnings_count: 0,
  skipped: [{ row: 5, name: 'Tea', reason: 'The price is missing or not a number.' }], warnings: [],
};
const file = () => new File(['Category,Name,Price'], 'menu.csv', { type: 'text/csv' });
const choose = (f: File): void => { fireEvent.change(screen.getByLabelText('Menu spreadsheet'), { target: { files: [f] } }); };

beforeEach(() => { jest.mocked(previewMenuSheet).mockResolvedValue(report); });

test('choosing a file shows what it would do and what it would skip, and saves nothing yet', async () => {
  render(<SheetImport />);
  choose(file());
  expect(await screen.findByText(/2 items will be added/)).toBeInTheDocument();
  expect(screen.getByText(/Sweets/)).toBeInTheDocument();
  expect(screen.getByText(/Row 5/)).toBeInTheDocument();
  expect(screen.getByText(/price is missing/)).toBeInTheDocument();
  expect(importMenuSheet).not.toHaveBeenCalled();
});

test('after a look, "Add" sends the same file and reports what was added', async () => {
  jest.mocked(importMenuSheet).mockResolvedValue({ ...report, success: true, categories_added: 1, items_added: 2, items_skipped: 0 } satisfies SheetImportResult);
  render(<SheetImport />);
  const f = file();
  choose(f);
  fireEvent.click(await screen.findByRole('button', { name: 'Add 2 items' }));
  await waitFor(() => expect(importMenuSheet).toHaveBeenCalledWith(f));
  expect(await screen.findByText(/2 items added, 1 categories added, 1 skipped/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Add 2 items/ })).toBeNull();
});

test('cancel throws the preview away', async () => {
  render(<SheetImport />);
  choose(file());
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  expect(screen.queryByText(/items? will be added/)).toBeNull();
});

test('nothing to add means nothing to confirm', async () => {
  jest.mocked(previewMenuSheet).mockResolvedValue({ ...report, items_to_add: 0, new_categories: [] });
  render(<SheetImport />);
  choose(file());
  expect(await screen.findByRole('button', { name: 'Add 0 items' })).toBeDisabled();
});
