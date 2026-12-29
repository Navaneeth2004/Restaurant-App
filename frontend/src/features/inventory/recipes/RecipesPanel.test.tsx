import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { recipeConfig, setRecipeConfig } from 'api/restaurant/recipes.api';
import RecipesPanel from './RecipesPanel';

jest.mock('api/restaurant/recipes.api');
jest.mock('./RecipeBoard', () => ({ __esModule: true, default: () => <div>the recipe board</div> }));
jest.mock('realtime/useSocketEvent');
jest.mock('realtime/useRefetchOnReconnect');

beforeEach(() => {
  jest.mocked(recipeConfig).mockResolvedValue({ allowed: true, enabled: false, auto_soldout: false });
  jest.mocked(setRecipeConfig).mockResolvedValue({ allowed: true, enabled: true, auto_soldout: false });
});

test('until the owner switches recipes on, the tab only explains them', async () => {
  render(<RecipesPanel />);
  expect(await screen.findByText('Recipes (optional)')).toBeInTheDocument();
  expect(screen.queryByText('the recipe board')).toBeNull();
  expect(setRecipeConfig).not.toHaveBeenCalled();
});

test('turning recipes on shows the recipe board', async () => {
  render(<RecipesPanel />);
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on recipes' }));
  await waitFor(() => expect(setRecipeConfig).toHaveBeenCalledWith({ enabled: true }));
  jest.mocked(recipeConfig).mockResolvedValue({ allowed: true, enabled: true, auto_soldout: false });
  expect(await screen.findByText('the recipe board')).toBeInTheDocument();
});
