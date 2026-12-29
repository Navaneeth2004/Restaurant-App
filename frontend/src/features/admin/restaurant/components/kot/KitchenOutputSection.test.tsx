import { fireEvent, render, screen } from '@testing-library/react';
import { createPairingCode } from 'api/access/devices.api';
import { helperInstaller, helperStatus } from 'api/restaurant/print.api';
import { fromSettings } from '../../hooks/settings-form';
import type { SettingsFormState } from '../../hooks/useSettingsForm';
import KitchenOutputSection from './KitchenOutputSection';

jest.mock('api/restaurant/print.api', () => ({ helperStatus: jest.fn(), helperInstaller: jest.fn() }));
jest.mock('api/access/devices.api', () => ({ createPairingCode: jest.fn() }));

beforeEach(() => {
  jest.mocked(helperStatus).mockResolvedValue({ online: 0, bill: 0 });
  jest.mocked(helperInstaller).mockResolvedValue({ available: true, version: '1.1.0' });
  jest.mocked(createPairingCode).mockResolvedValue({ code: '123456', expires_at: new Date(Date.now() + 600000).toISOString(), pair_url: '', role_lock: 'printer' });
});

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

test('the admin can make a code for the print helper and sees the address to type', async () => {
  render(<KitchenOutputSection s={state('kot')} />);
  expect(await screen.findByText(/Not connected/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Get a code for a helper' }));
  expect(await screen.findByText('123456')).toBeInTheDocument();
});
