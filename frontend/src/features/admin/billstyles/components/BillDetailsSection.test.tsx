import { fireEvent, render, screen } from '@testing-library/react';
import BillDetailsSection from './BillDetailsSection';

const form = { upi_id: '', upi_name: '', review_url: '', social_handles: '', offer_text: '', offer_days: '', fssai: '' };

test('each field reports what is typed, and the number fields keep only digits', () => {
  const set = jest.fn();
  render(<BillDetailsSection form={form} set={set} />);
  fireEvent.change(screen.getByLabelText('UPI ID'), { target: { value: 'cafe@okhdfc' } });
  expect(set).toHaveBeenLastCalledWith('upi_id', 'cafe@okhdfc');
  fireEvent.change(screen.getByLabelText('Offer valid for (days)'), { target: { value: '3o' } });
  expect(set).toHaveBeenLastCalledWith('offer_days', '3');
  fireEvent.change(screen.getByLabelText('FSSAI licence number'), { target: { value: '12-34' } });
  expect(set).toHaveBeenLastCalledWith('fssai', '1234');
});
