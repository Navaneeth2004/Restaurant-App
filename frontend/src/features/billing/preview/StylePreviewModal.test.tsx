import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import StylePreviewModal from './StylePreviewModal';

const open = () => render(<StylePreviewModal name="Classic" spec={DEFAULT_BILL_SPEC} onClose={jest.fn()} />);

test('opens on the paper view with a roll of the style\'s width, and the screen view drops the roll', () => {
  open();
  expect(screen.getByTestId('bill-roll')).toHaveClass('bill-thermal-sim');
  expect(screen.getByTestId('bill-roll')).toHaveAttribute('data-paper', '58mm');
  fireEvent.click(screen.getByRole('tab', { name: 'On screen' }));
  expect(screen.getByTestId('bill-roll')).not.toHaveClass('bill-thermal-sim');
});

test('the paper roll can be switched to 80 mm to see how the style fits', () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: '80 mm' }));
  expect(screen.getByTestId('bill-roll')).toHaveAttribute('data-paper', '80mm');
});

test('Print demo prints through the real bill printing', async () => {
  const print = jest.spyOn(window, 'print').mockImplementation(() => undefined);
  open();
  fireEvent.click(screen.getByRole('button', { name: /Print demo/ }));
  await screen.findByRole('button', { name: /Print demo/ });
  await new Promise(r => setTimeout(r, 0));
  expect(print).toHaveBeenCalledTimes(1);
  print.mockRestore();
});
