import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getPushInfo } from 'api/push/push.api';
import { updateSettings } from 'api/restaurant/settings.api';
import { DEFAULT_SETTINGS, SettingsContext } from 'state/settings/settings-context';
import type { Settings } from 'types/core/settings';
import LeakGuardSection from './LeakGuardSection';

jest.mock('api/restaurant/settings.api', () => ({ updateSettings: jest.fn() }));
jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('api/push/push.api', () => ({ getPushInfo: jest.fn(), subscribePush: jest.fn(), unsubscribePush: jest.fn() }));

const show = (s: Partial<Settings>) => render(<SettingsContext.Provider value={{ settings: { ...DEFAULT_SETTINGS, ...s }, refresh: jest.fn() }}><LeakGuardSection /></SettingsContext.Provider>);

beforeEach(() => {
  (updateSettings as jest.Mock).mockResolvedValue(undefined);
  (getPushInfo as jest.Mock).mockResolvedValue({ key: 'k', subscribed: false });
});

test('it starts off, and turning it on is saved at once', async () => {
  show({});
  expect(screen.getByText('Off')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('switch', { name: 'Alert me' }));
  await waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ leak_alerts: 'true' }));
});

test('when on it shows the suggested amounts, and an amount is saved when you leave the box', async () => {
  show({ leak_alerts: 'true' });
  const box = screen.getByLabelText(/A discount of at least/);
  expect(box).toHaveValue('500');
  fireEvent.change(box, { target: { value: '250' } });
  fireEvent.blur(box);
  await waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ leak_discount_amount: '250' }));
});

test('emptying an amount means never', async () => {
  show({ leak_alerts: 'true', leak_short_amount: '100' });
  const box = screen.getByLabelText(/closed short by at least/);
  fireEvent.change(box, { target: { value: '' } });
  fireEvent.blur(box);
  await waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ leak_short_amount: '' }));
});
