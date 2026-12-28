import { render, screen } from '@testing-library/react';
import { DEFAULT_BILL_SPEC, newBlock } from 'lib/billing/bill-blocks';
import { sampleBillData } from 'features/billing/preview/sample-data';
import BillDocument from './BillDocument';

test('every block sits inside a side gutter, so a custom bill is not flush with the edges', () => {
  render(<BillDocument spec={DEFAULT_BILL_SPEC} data={sampleBillData()} />);
  expect(screen.getAllByTestId('bill-gutter')).toHaveLength(DEFAULT_BILL_SPEC.blocks.length);
});

test('the token block shows on a parcel bill (its P number) and not on a dine-in bill', () => {
  const spec = { ...DEFAULT_BILL_SPEC, blocks: [...DEFAULT_BILL_SPEC.blocks, newBlock('token')] };
  const { rerender } = render(<BillDocument spec={spec} data={sampleBillData(undefined, 'dine_in')} />);
  expect(screen.queryByText('TOKEN')).not.toBeInTheDocument();
  rerender(<BillDocument spec={spec} data={sampleBillData(undefined, 'parcel')} />);
  expect(screen.getByText('TOKEN')).toBeInTheDocument();
  expect(screen.getByText('P4')).toBeInTheDocument();
});
