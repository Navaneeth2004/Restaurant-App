import { render, screen, within } from '@testing-library/react';
import Modal from './Modal';

test('a dialog is drawn under <body>, not inside the screen that opened it, so it cannot push that screen around', () => {
  render(<div data-testid="screen" className="space-y-4"><p>page</p><Modal title="Sure?"><p>Really?</p></Modal></div>);
  expect(screen.getByRole('dialog', { name: 'Sure?' })).toBeInTheDocument();
  expect(within(screen.getByTestId('screen')).queryByRole('dialog')).toBeNull();
});
