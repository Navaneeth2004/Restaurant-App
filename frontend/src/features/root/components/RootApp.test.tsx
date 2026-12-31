import { fireEvent, render, screen } from '@testing-library/react';
import { ApiError } from 'api/errors';
import { rootLogin, rootMe, rootOverview, rootVerify, serverBackups } from 'api/platform/root.api';
import RootApp from './RootApp';

jest.mock('api/platform/root.api', () => ({ rootMe: jest.fn(), rootLogin: jest.fn(), rootVerify: jest.fn(), rootLogout: jest.fn().mockResolvedValue({}), rootOverview: jest.fn(), serverBackups: jest.fn(), runServerBackup: jest.fn() }));
const overview = { restaurants: { total: 2, by_status: { active: 2 } }, owners: 2, devices: 3, tickets: { open: 1, critical_open: 0 }, connected_sockets: 4, trial_ending_soon: [], recent_tickets: [], recently_active: [], server: { node: 'v20', uptime_s: 3700, memory_mb: 90, deployment: 'cloud' } };
beforeEach(() => { jest.clearAllMocks(); (rootOverview as jest.Mock).mockResolvedValue(overview); (serverBackups as jest.Mock).mockResolvedValue({ at: null, size_mb: 0, age_hours: null, stale: true, count: 0, keep: 14, dir: '', auto: true, copy: null }); });

test('signed out: password first, then the emailed code, then the console', async () => {
  (rootMe as jest.Mock).mockRejectedValue(new ApiError(401, 'Please log in.'));
  (rootLogin as jest.Mock).mockRejectedValueOnce(new ApiError(401, 'Incorrect email or password.')).mockResolvedValueOnce({ needs_code: true, email: 'root@x.com' });
  (rootVerify as jest.Mock).mockRejectedValueOnce(new ApiError(401, 'That code is not right or has expired.')).mockResolvedValueOnce({ email: 'root@x.com' });
  render(<RootApp />);
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'root@x.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'nope' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'rootpassword1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '111111' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('not right');
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '222222' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Restaurants')).toBeInTheDocument();
  expect(await screen.findByText('1h 1m')).toBeInTheDocument();     // 3700 s of server uptime
});

test('an existing session goes straight to the console and the tabs switch', async () => {
  (rootMe as jest.Mock).mockResolvedValue({ email: 'root@x.com' });
  render(<RootApp />);
  expect(await screen.findByText('root@x.com')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
});
