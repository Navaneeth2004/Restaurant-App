import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getRecipe, saveRecipe } from 'api/restaurant/recipes.api';
import type { Ingredient } from 'types/restaurant/inventory';
import type { Dish } from 'types/restaurant/recipes';
import RecipeModal from './RecipeModal';

jest.mock('api/restaurant/recipes.api');

const dish: Dish = { id: 5, name: 'Chicken Fry', category: 'Starters', price: 100, has_recipe: true, lines: 1, cost: 40, margin: 60, margin_pct: 60, sold: 3, revenue: 300 };
const chicken: Ingredient = { id: 1, name: 'Chicken', unit: 'kg', stock: 10, low_level: 1, cost: 200, low: false, empty: false };
const onSaved = jest.fn();
const onClose = jest.fn();

beforeEach(() => {
  onSaved.mockReset(); onClose.mockReset();
  jest.mocked(getRecipe).mockResolvedValue({ id: 5, name: 'Chicken Fry', price: 100, cost: 40, margin: 60, margin_pct: 60, lines: [{ ingredient_id: 1, name: 'Chicken', unit: 'kg', quantity: 0.2, cost: 200, line_cost: 40 }] });
  jest.mocked(saveRecipe).mockResolvedValue({ id: 5, name: 'Chicken Fry', price: 100, cost: 60, margin: 40, margin_pct: 40, lines: [] });
});

const open = () => render(<RecipeModal dish={dish} dishes={[dish]} ingredients={[chicken]} sym="₹" onClose={onClose} onSaved={onSaved} />);

test('the cost and margin follow what is typed', async () => {
  open();
  const amount = await screen.findByLabelText('Amount per portion');
  expect(screen.getByText(/Cost per portion/).textContent).toContain('₹40.00');
  fireEvent.change(amount, { target: { value: '0.3' } });
  expect(screen.getByText(/Cost per portion/).textContent).toContain('₹60.00');
});

test('saving sends the amounts as typed, and refreshes the list', async () => {
  open();
  fireEvent.change(await screen.findByLabelText('Amount per portion'), { target: { value: '0.3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
  await waitFor(() => expect(saveRecipe).toHaveBeenCalledWith(5, [{ ingredient_id: 1, quantity: '0.3' }]));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
});

test('a row without an amount is left out when saving', async () => {
  open();
  fireEvent.click(await screen.findByRole('button', { name: '+ Add ingredient' }));
  expect(screen.getByText(/left out when you save/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
  await waitFor(() => expect(saveRecipe).toHaveBeenCalledWith(5, [{ ingredient_id: 1, quantity: '0.2' }]));
});
