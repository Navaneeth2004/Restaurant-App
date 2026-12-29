import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import type { BillStyle } from 'types/core/bill-style';
import StyleCard from './StyleCard';

const style = (over: Partial<BillStyle> = {}): BillStyle => ({ slug: 'classic', name: 'Classic', description: '', builtin: false, selected: false, spec: DEFAULT_BILL_SPEC, ...over });
const show = (s: BillStyle) => {
  const fns = { onUse: jest.fn(), onPreview: jest.fn() };
  render(<StyleCard style={s} busy={false} {...fns} />);
  return fns;
};

test('a style can be used', () => {
  const { onUse } = show(style());
  fireEvent.click(screen.getByRole('button', { name: 'Use this style' }));
  expect(onUse).toHaveBeenCalledWith('classic');
});

test('the style in use has no use button, but can still be previewed', () => {
  const { onPreview } = show(style({ selected: true }));
  expect(screen.getByText('In use')).toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Preview & print demo' }));
  expect(onPreview).toHaveBeenCalledTimes(1);
});
