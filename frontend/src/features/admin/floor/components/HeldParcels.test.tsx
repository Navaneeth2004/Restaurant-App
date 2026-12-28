import { render, screen } from '@testing-library/react';
import type { Order } from 'types/restaurant/orders';
import HeldParcels from './HeldParcels';

const held = (id: string, table: string): Order => ({ id, table_id: table, status: 'closed', created_at: '', delivered_at: null, total: 0, items: [], kitchen_pending: 1 });

test('nothing shows when no paid parcel is waiting', () => {
  render(<HeldParcels orders={[]} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('each waiting parcel shows once by its number, lowest first', () => {
  render(<HeldParcels orders={[held('a', 'P7'), held('b', 'P3'), held('c', 'P7')]} />);
  expect(screen.getByRole('status')).toHaveTextContent('Parcels in kitchen: 2P3P7');
});
