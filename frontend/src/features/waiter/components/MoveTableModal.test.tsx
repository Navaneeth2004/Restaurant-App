import { fireEvent, render, screen } from '@testing-library/react';
import type { Table } from 'types/restaurant/tables';
import MoveTableModal from './MoveTableModal';

const table = (id: string, status: Table['status']): Table => ({ id, label: id, seats: 4, status, occupied_since: null });
const tables = [table('T1', 'occupied'), table('T2', 'empty'), table('T3', 'occupied'), { ...table('P1', 'empty'), is_parcel: 1 as const }];

function open() {
  const onMove = jest.fn();
  render(<MoveTableModal from={tables[0]} tables={tables} busy={false} onMove={onMove} onClose={jest.fn()} />);
  return onMove;
}

test('lists the other dine-in tables only, free ones to move to and busy ones to merge with', () => {
  open();
  expect(screen.getByRole('button', { name: /T2/ })).toHaveTextContent('Free');
  expect(screen.getByRole('button', { name: /T3/ })).toHaveTextContent('merge');
  expect(screen.queryByRole('button', { name: /P1/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /^T1/ })).toBeNull();
});

test('picking a busy table asks to merge, and confirming moves from the open table to it', () => {
  const onMove = open();
  fireEvent.click(screen.getByRole('button', { name: /T3/ }));
  expect(screen.getByText(/one bill for both/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
  expect(onMove).toHaveBeenCalledWith(tables[0], tables[2]);
});

test('picking a free table asks to move', () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: /T2/ }));
  expect(screen.getByRole('button', { name: 'Move' })).toBeInTheDocument();
});
