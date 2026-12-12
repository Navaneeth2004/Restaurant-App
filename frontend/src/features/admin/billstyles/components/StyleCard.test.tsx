import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import type { AvailableBillStyle } from 'types/core/bill-style';
import StyleCard from './StyleCard';

const style = (over: Partial<AvailableBillStyle> = {}): AvailableBillStyle =>
  ({ slug: 'classic', name: 'Classic', description: '', price: 99, state: 'locked', selected: false, spec: DEFAULT_BILL_SPEC, ...over });
const show = (s: AvailableBillStyle) => {
  const fns = { onUse: jest.fn(), onRequest: jest.fn() };
  render(<StyleCard style={s} sym="₹" busy={false} {...fns} />);
  return fns;
};

test('a locked style shows its price and can only be requested', () => {
  const { onUse, onRequest } = show(style());
  expect(screen.getByText('₹99')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Request unlock' }));
  expect(onRequest).toHaveBeenCalledTimes(1);
  expect(onUse).not.toHaveBeenCalled();
});

test('a free style can be used; a paid one that was unlocked says so', () => {
  const { onUse } = show(style({ state: 'free', price: 99 }));
  expect(screen.getByText('Unlocked')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use this style' }));
  expect(onUse).toHaveBeenCalledWith('classic');
});

test('the style in use has no button', () => {
  show(style({ state: 'free', selected: true }));
  expect(screen.getByText('In use')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
