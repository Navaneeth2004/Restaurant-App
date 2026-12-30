import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { DEFAULT_SETTINGS } from 'state/settings/settings-context';
import { FormKey, fromSettings } from 'features/admin/restaurant/hooks/settings-form';
import BillChargesSection from './BillChargesSection';

function Harness({ initial = '[]', seen }: { initial?: string; seen: (json: string) => void }) {
  const [form, setForm] = useState({ ...fromSettings(DEFAULT_SETTINGS), bill_charges: initial });
  const set = (key: FormKey, value: string): void => { setForm(f => ({ ...f, [key]: value })); if (key === 'bill_charges') seen(value); };
  return <BillChargesSection s={{ form, set }} />;
}

test('with no charges the bills show only the food and GST, and a charge can be added', () => {
  const seen = jest.fn();
  render(<Harness seen={seen} />);
  expect(screen.getByText(/No charges/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '+ Add a charge' }));
  fireEvent.change(screen.getByLabelText('Charge 1 name'), { target: { value: 'Service charge ' } });
  fireEvent.change(screen.getByLabelText('Charge 1 amount'), { target: { value: '10' } });
  fireEvent.change(screen.getByLabelText('Charge 1 applies to'), { target: { value: 'dine_in' } });
  expect(JSON.parse(seen.mock.calls.at(-1)[0])).toEqual([{ label: 'Service charge ', type: 'percent', value: '10', applies: 'dine_in' }]);
});

test('saved charges are shown and can be removed; at most six', () => {
  const seen = jest.fn();
  const six = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ label: `C${i}`, type: 'fixed', value: i, applies: 'all' })));
  render(<Harness initial={six} seen={seen} />);
  expect(screen.getByLabelText('Charge 3 name')).toHaveValue('C2');
  expect(screen.queryByRole('button', { name: '+ Add a charge' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove charge 1' }));
  expect(JSON.parse(seen.mock.calls.at(-1)[0])).toHaveLength(5);
});
