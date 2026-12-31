import { render, screen } from '@testing-library/react';
import { useKitchenOrders } from 'features/kitchen/hooks/useKitchenOrders';
import { useKitchens } from 'features/kitchen/hooks/useKitchens';
import type { Order } from 'types/restaurant/orders';
import PassView from './PassView';

jest.mock('features/kitchen/hooks/useKitchenOrders', () => ({ useKitchenOrders: jest.fn() }));
jest.mock('features/kitchen/hooks/useKitchens', () => ({ useKitchens: jest.fn() }));

const mockOrders = useKitchenOrders as jest.Mock;
const mockKitchens = useKitchens as jest.Mock;

const order = (items: Array<Record<string, unknown>>): Order =>
  ({ id: 'o1', table_id: 'T4', status: 'active', created_at: new Date().toISOString(), items } as unknown as Order);

beforeEach(() => {
  mockKitchens.mockReturnValue([{ id: 1, name: 'Main', is_main: 1, kot_enabled: 1, kot_off: '' }, { id: 2, name: 'Tandoor', is_main: 0, kot_enabled: 1, kot_off: '' }]);
});

test('shows a table with every dish, its kitchen, and says when one dish is still cooking', () => {
  mockOrders.mockReturnValue({ orders: [order([
    { id: 1, name: 'Dal', quantity: 1, kitchen_id: null, ready_at: '2026-01-01', held: 0 },
    { id: 2, name: 'Naan', quantity: 2, kitchen_id: 2, ready_at: null, held: 0 },
  ])], loading: false, error: null, reload: jest.fn() });
  render(<PassView />);
  const card = screen.getByRole('region', { name: 'Table T4' });
  expect(card).toHaveTextContent('Dal');
  expect(card).toHaveTextContent('Tandoor');
  expect(card).toHaveTextContent('One dish still cooking');
});

test('says so when nothing is in the kitchens', () => {
  mockOrders.mockReturnValue({ orders: [], loading: false, error: null, reload: jest.fn() });
  render(<PassView />);
  expect(screen.getByText(/nothing in the kitchens/i)).toBeInTheDocument();
});
