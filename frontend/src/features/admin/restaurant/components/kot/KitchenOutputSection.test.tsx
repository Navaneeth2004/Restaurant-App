import { fireEvent, render, screen } from '@testing-library/react';
import { fromSettings } from '../../hooks/settings-form';
import type { SettingsFormState } from '../../hooks/useSettingsForm';
import KitchenOutputSection from './KitchenOutputSection';

const state = (output: string, set = jest.fn()): SettingsFormState => ({
  form: { ...fromSettings({ restaurant_name: '', address: '', phone: '', bill_footer: '', tax_percent: '5', brand_color: '#f97316', currency_symbol: '₹' }), kitchen_output: output },
  set, kitchenKot: {}, chooseKitchenKot: jest.fn(), dirty: false, problem: null, busy: false, save: jest.fn(), logo: null, removeLogo: false, pickLogo: jest.fn(), dropLogo: jest.fn(), currentLogoUrl: '',
});

test('with the kitchen screen only there is nothing to set up for paper', () => {
  render(<KitchenOutputSection s={state('screen')} />);
  expect(screen.queryByRole('radio', { name: '80 mm roll' })).toBeNull();
});

test('choosing printed tickets is saved into the form', () => {
  const set = jest.fn();
  render(<KitchenOutputSection s={state('screen', set)} />);
  fireEvent.click(screen.getByRole('radio', { name: 'Printed tickets (KOT)' }));
  expect(set).toHaveBeenCalledWith('kitchen_output', 'kot');
});

test('with printed tickets the paper can be chosen and the tickets previewed', () => {
  render(<KitchenOutputSection s={state('both')} />);
  expect(screen.getByRole('radio', { name: '80 mm roll' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Preview tickets' }));
  expect(screen.getByRole('dialog', { name: 'Ticket preview' })).toBeInTheDocument();
});
