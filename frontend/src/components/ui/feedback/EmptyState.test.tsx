import { render, screen } from '@testing-library/react';
import EmptyState from './EmptyState';

jest.mock('components/ui/base/Icon', () => ({ __esModule: true, default: () => <span data-testid="icon" /> }));

test('shows the title and hint, and an icon tile only when an icon is given', () => {
  const { rerender } = render(<EmptyState title="Nothing here" hint="Come back later" />);
  expect(screen.getByText('Nothing here')).toBeInTheDocument();
  expect(screen.getByText('Come back later')).toBeInTheDocument();
  expect(screen.queryByTestId('icon')).not.toBeInTheDocument();
  rerender(<EmptyState title="Nothing has been deleted" icon="trash" />);
  expect(screen.getByTestId('icon')).toBeInTheDocument();
});
