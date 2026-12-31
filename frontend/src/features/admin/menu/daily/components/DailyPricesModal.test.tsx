import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { markDailyPrice, setDailyPrices } from 'api/restaurant/catalog.api';
import type { MenuItem } from 'types/restaurant/catalog';
import DailyPricesModal from './DailyPricesModal';

jest.mock('api/restaurant/catalog.api', () => ({ setDailyPrices: jest.fn(), markDailyPrice: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const item = (id: number, name: string, price: number, extra: Partial<MenuItem> = {}): MenuItem => ({ id, name, description: '', price, category_id: 1, category_name: 'Mains', image_path: null, available: 1, ...extra });
const items = [item(1, 'Fish curry', 300, { daily_price: 1, price_stale: true }), item(2, 'Biryani', 200)];

beforeEach(() => { (setDailyPrices as jest.Mock).mockResolvedValue(undefined); (markDailyPrice as jest.Mock).mockResolvedValue(undefined); });

test('shows what is not set today, and saves the typed prices', async () => {
  const onChanged = jest.fn();
  render(<DailyPricesModal items={items} sym="₹" onChanged={onChanged} onClose={jest.fn()} />);
  expect(screen.getByText('Not set today')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Today's price of Fish curry"), { target: { value: '340.5' } });
  fireEvent.click(screen.getByRole('button', { name: "Save today's prices" }));
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(setDailyPrices).toHaveBeenCalledWith([{ id: 1, price: 340.5 }]);
});

test('an item can be added to the daily list', async () => {
  const onChanged = jest.fn();
  render(<DailyPricesModal items={items} sym="₹" onChanged={onChanged} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Add an item whose price changes every day'), { target: { value: '2' } });
  await waitFor(() => expect(markDailyPrice).toHaveBeenCalledWith(2, true));
});
