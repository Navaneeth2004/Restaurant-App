import { fireEvent, render, screen } from '@testing-library/react';
import type { MenuItem } from 'types/restaurant/catalog';
import ItemPickerModal from './ItemPickerModal';

const base: MenuItem = { id: 1, name: 'Biryani', description: '', price: 120, category_id: 1, category_name: 'Mains', image_path: null, available: 1 };
const half = { id: 10, name: 'Half', price: 70, portion_factor: 0.5, available: 1 };
const full = { id: 11, name: 'Full', price: 120, portion_factor: 1, available: 1 };
const spice = { id: 6, name: 'Spice', required: 1, multiple: 0, addons: [{ id: 60, name: 'Mild', price: 0, available: 1 }, { id: 61, name: 'Hot', price: 0, available: 1 }] };
const extras = { id: 5, name: 'Extras', required: 0, multiple: 1, addons: [{ id: 50, name: 'Egg', price: 10, available: 1 }, { id: 51, name: 'Cheese', price: 20, available: 1 }] };

test('the first portion is chosen, a required group blocks adding, and the line carries portion, add-ons and the price', () => {
  const onAdd = jest.fn();
  const onClose = jest.fn();
  render(<ItemPickerModal item={{ ...base, variants: [half, full], addon_groups: [spice, extras] }} sym="₹" onAdd={onAdd} onClose={onClose} />);
  const add = screen.getByRole('button', { name: /Add to order/ });
  expect(add).toBeDisabled();
  expect(screen.getByText('Choose Spice to continue.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /Hot/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Egg/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Cheese/ }));
  expect(add).toHaveTextContent('₹100.00');                       // Half 70 + Egg 10 + Cheese 20
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(add).toHaveTextContent('₹200.00');
  fireEvent.click(add);
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
    menu_item_id: 1, name: 'Biryani (Half)', price: 100, quantity: 2, variant_id: 10, addon_ids: [61, 50, 51], addon_names: ['Hot', 'Egg', 'Cheese'], portion_factor: 0.5,
  }));
  expect(onClose).toHaveBeenCalled();
});

test('an add-on group that allows one choice swaps the old choice for the new one', () => {
  render(<ItemPickerModal item={{ ...base, addon_groups: [spice] }} sym="₹" onAdd={jest.fn()} onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('radio', { name: /Mild/ }));
  fireEvent.click(screen.getByRole('radio', { name: /Hot/ }));
  expect(screen.getByRole('radio', { name: /Mild/ })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: /Hot/ })).toBeChecked();
});

test('a weighed item asks for the weight and prices it per kg', () => {
  const onAdd = jest.fn();
  render(<ItemPickerModal item={{ ...base, name: 'Fish', price: 400, sold_by: 'weight', unit: 'kg' }} sym="₹" onAdd={onAdd} onClose={jest.fn()} />);
  const add = screen.getByRole('button', { name: /Add to order/ });
  expect(add).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Weight/), { target: { value: '0.75' } });
  expect(add).toHaveTextContent('₹300.00');
  fireEvent.click(add);
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ quantity: 0.75, price: 400, unit: 'kg' }));
});

test('an open-price item takes the typed price, up to the highest the owner allowed', () => {
  const onAdd = jest.fn();
  render(<ItemPickerModal item={{ ...base, name: 'Special', price: 0, open_max: 500 }} sym="₹" onAdd={onAdd} onClose={jest.fn()} />);
  const add = screen.getByRole('button', { name: /Add to order/ });
  fireEvent.change(screen.getByLabelText(/Price/), { target: { value: '600' } });
  expect(add).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Price/), { target: { value: '450' } });
  expect(add).toBeEnabled();
  fireEvent.click(add);
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ price: 450, quantity: 1 }));
});
