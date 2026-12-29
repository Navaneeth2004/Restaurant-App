import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import type { BillStyle } from 'types/core/bill-style';
import ParcelStyleRow from './ParcelStyleRow';

const style = (slug: string): BillStyle => ({ slug, name: slug, description: '', builtin: false, selected: false, spec: DEFAULT_BILL_SPEC });

test('parcel bills can follow the other bills, use the standard bill, or any of the restaurant\'s styles', () => {
  const onPick = jest.fn();
  render(<ParcelStyleRow styles={[style('plain'), style('fancy')]} value="" standard="_standard" busy={false} onPick={onPick} />);
  expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Same as the other bills', 'Standard bill', 'plain', 'fancy']);
  fireEvent.change(screen.getByLabelText('Style for parcel bills'), { target: { value: 'plain' } });
  expect(onPick).toHaveBeenCalledWith('plain');
});
