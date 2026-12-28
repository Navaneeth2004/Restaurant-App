import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import type { AvailableBillStyle } from 'types/core/bill-style';
import ParcelStyleRow from './ParcelStyleRow';

const style = (slug: string, state: 'free' | 'locked'): AvailableBillStyle => ({ slug, name: slug, description: '', price: 0, state, selected: false, spec: DEFAULT_BILL_SPEC });

test('parcel bills can follow the other bills, use the standard bill, or any style that is unlocked', () => {
  const onPick = jest.fn();
  render(<ParcelStyleRow styles={[style('plain', 'free'), style('fancy', 'locked')]} value="" standard="_standard" busy={false} onPick={onPick} />);
  expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Same as the other bills', 'Standard bill', 'plain']);
  fireEvent.change(screen.getByLabelText('Style for parcel bills'), { target: { value: 'plain' } });
  expect(onPick).toHaveBeenCalledWith('plain');
});
