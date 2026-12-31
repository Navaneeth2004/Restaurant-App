import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getPushInfo, subscribePush, unsubscribePush } from 'api/push/push.api';
import PushAlerts from './PushAlerts';

jest.mock('state/toast/useToast', () => ({ useToast: () => jest.fn() }));
jest.mock('api/push/push.api', () => ({ getPushInfo: jest.fn(), subscribePush: jest.fn(), unsubscribePush: jest.fn() }));

const mockUnsubscribe = jest.fn();
const mockSubscription = { endpoint: 'https://push.test/1', toJSON: () => ({ endpoint: 'https://push.test/1', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: mockUnsubscribe };
const mockPushManager = { subscribe: jest.fn(), getSubscription: jest.fn() };

function browser(over: { secure?: boolean; permission?: string; push?: boolean } = {}): void {
  Object.defineProperty(window, 'isSecureContext', { value: over.secure ?? true, configurable: true });
  Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: () => Promise.resolve({ pushManager: mockPushManager }) }, configurable: true });
  if (over.push === false) delete (window as { PushManager?: unknown }).PushManager; else Object.defineProperty(window, 'PushManager', { value: function PushManager() { return undefined; }, configurable: true });
  Object.defineProperty(window, 'Notification', { value: Object.assign(jest.fn(), { permission: over.permission ?? 'default', requestPermission: jest.fn().mockResolvedValue('granted') }), configurable: true });
}

beforeEach(() => {
  (getPushInfo as jest.Mock).mockResolvedValue({ key: 'BAQAAQ', subscribed: false });
  (subscribePush as jest.Mock).mockResolvedValue(undefined);
  (unsubscribePush as jest.Mock).mockResolvedValue(undefined);
  mockPushManager.subscribe.mockResolvedValue(mockSubscription);
  mockPushManager.getSubscription.mockResolvedValue(mockSubscription);
  mockUnsubscribe.mockResolvedValue(true);
});

test('on a plain http address it says why phone alerts are unavailable, and offers no switch', () => {
  browser({ secure: false });
  render(<PushAlerts />);
  expect(screen.getByText(/secure \(https\) address/)).toBeInTheDocument();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

test('a browser that cannot do push, or has it blocked, says so', () => {
  browser({ push: false });
  const { unmount } = render(<PushAlerts />);
  expect(screen.getByText(/Home Screen/)).toBeInTheDocument();
  unmount();
  browser({ permission: 'denied' });
  render(<PushAlerts />);
  expect(screen.getByText(/blocked for this site/)).toBeInTheDocument();
});

test('turning it on asks the browser, subscribes, and tells the server where to send alerts', async () => {
  browser();
  render(<PushAlerts />);
  fireEvent.click(await screen.findByRole('switch', { name: 'Alert this phone when the app is closed' }));
  await waitFor(() => expect(subscribePush).toHaveBeenCalledWith(expect.objectContaining({ endpoint: 'https://push.test/1' })));
  expect(mockPushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
  expect(await screen.findByRole('switch', { checked: true })).toBeInTheDocument();
});

test('turning it off removes this phone on the server and in the browser', async () => {
  (getPushInfo as jest.Mock).mockResolvedValue({ key: 'BAQAAQ', subscribed: true });
  browser();
  render(<PushAlerts />);
  fireEvent.click(await screen.findByRole('switch', { checked: true }));
  await waitFor(() => expect(unsubscribePush).toHaveBeenCalledWith('https://push.test/1'));
  expect(mockUnsubscribe).toHaveBeenCalled();
});
