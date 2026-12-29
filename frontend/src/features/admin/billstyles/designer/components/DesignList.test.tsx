import { render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';
import type { BillStyle } from 'types/core/bill-style';
import DesignList from './DesignList';

const style = (slug: string, builtin: boolean): BillStyle => ({ slug, name: slug, description: '', builtin, selected: false, spec: DEFAULT_BILL_SPEC });

test('a ready-made style can only be copied; the restaurant\'s own can also be edited and deleted', () => {
  render(<DesignList styles={[style('_pay-by-qr', true), style('mine', false)]} onEdit={jest.fn()} onCopy={jest.fn()} onDelete={jest.fn()} />);
  expect(screen.getByText('Ready-made')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Copy' })).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
});
