import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listedAddonPrices, listedPrices, saveListedAddonPrices, saveListedPrices } from 'api/restaurant/pricelists.api';
import type { MenuItem } from 'types/restaurant/catalog';
import PriceGrid from './PriceGrid';

jest.mock('api/restaurant/pricelists.api', () => ({ listedPrices: jest.fn(), saveListedPrices: jest.fn(), listedAddonPrices: jest.fn(), saveListedAddonPrices: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));

const item = (id: number, name: string, price: number, extra: Partial<MenuItem> = {}): MenuItem => ({ id, name, description: '', price, category_id: 1, category_name: 'Mains', image_path: null, available: 1, ...extra });
const items = [item(1, 'Biryani', 200), item(2, 'Lassi', 60, { variants: [{ id: 7, name: 'Half', price: 40, portion_factor: 0.5, available: 1 }, { id: 8, name: 'Full', price: 60, portion_factor: 1, available: 1 }] }), item(3, 'Fish', 0, { open_max: 500 })];

beforeEach(() => { (listedPrices as jest.Mock).mockResolvedValue([{ menu_item_id: 1, variant_id: 0, price: 240 }]); (saveListedPrices as jest.Mock).mockResolvedValue([]); (listedAddonPrices as jest.Mock).mockResolvedValue([{ addon_id: 31, price: 35 }]); (saveListedAddonPrices as jest.Mock).mockResolvedValue([]); });

test('shows the list price, keeps portions apart, skips open-price items, and saves only what was changed', async () => {
  const onSaved = jest.fn();
  render(<PriceGrid listId={5} items={items} sym="₹" onSaved={onSaved} />);
  await waitFor(() => expect(screen.getByLabelText('Price of Biryani on this list')).toHaveValue(240));
  expect(screen.getByLabelText('Price of Lassi (Half) on this list')).toHaveValue(null);
  expect(screen.queryByLabelText('Price of Fish on this list')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Price of Lassi (Full) on this list'), { target: { value: '75' } });
  fireEvent.change(screen.getByLabelText('Price of Biryani on this list'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save prices' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(saveListedPrices).toHaveBeenCalledWith(5, expect.arrayContaining([{ menu_item_id: 1, variant_id: 0, price: null }, { menu_item_id: 2, variant_id: 8, price: 75 }]));
});

test('add-ons are listed once with the price they cost on this list, and a changed add-on price is saved on its own', async () => {
  const group = { id: 4, name: 'Extras', required: 0, multiple: 1, addons: [{ id: 31, group_id: 4, name: 'Cheese', price: 20, available: 1 }, { id: 32, group_id: 4, name: 'Nuts', price: 15, available: 1 }] };
  const withExtras = [item(1, 'Biryani', 200, { addon_groups: [group] }), item(3, 'Pizza', 300, { addon_groups: [group] })];
  render(<PriceGrid listId={5} items={withExtras} sym="₹" onSaved={jest.fn()} />);
  await waitFor(() => expect(screen.getByLabelText('Price of Cheese (Extras) on this list')).toHaveValue(35));
  expect(screen.getAllByLabelText('Price of Nuts (Extras) on this list')).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('Price of Nuts (Extras) on this list'), { target: { value: '25' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save prices' }));
  await waitFor(() => expect(saveListedAddonPrices).toHaveBeenCalledWith(5, [{ addon_id: 32, price: 25 }]));
  expect(saveListedPrices).not.toHaveBeenCalled();
});
