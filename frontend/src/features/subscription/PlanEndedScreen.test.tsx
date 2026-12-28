import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { submitBugReport } from 'api/office/support.api';
import { DeviceContext } from 'state/device/device-context';
import type { DeviceStatus } from 'types/core/auth';
import PlanEndedScreen from './PlanEndedScreen';

jest.mock('api/office/support.api', () => ({ submitBugReport: jest.fn() }));
jest.mock('state/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 1, name: 'Ann', role: 'admin' } }) }));
const submit = submitBugReport as jest.Mock;

const ended: DeviceStatus = { linked: true, plan_ended: { ended_at: '2026-01-05T10:00:00.000Z', contact: 'help@x.com' } };
const show = (status: DeviceStatus | null) => render(
  <DeviceContext.Provider value={{ status, offline: false, suspendedMessage: null, refresh: () => undefined }}><PlanEndedScreen /></DeviceContext.Provider>,
);
beforeEach(() => { sessionStorage.clear(); submit.mockReset(); submit.mockResolvedValue({ success: true }); });

test('nothing shows while the plan is running', () => {
  show({ linked: true });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('an ended plan shows the date and the contact', () => {
  show(ended);
  expect(screen.getByRole('dialog', { name: 'Plan ended' })).toHaveTextContent(/Your plan ended on/);
  expect(screen.getByText('help@x.com')).toBeInTheDocument();
});

test('"Request extension" sends a ticket in the Subscription category, once', async () => {
  show(ended);
  fireEvent.click(screen.getByRole('button', { name: 'Request extension' }));
  expect(await screen.findByText(/Request sent/)).toBeInTheDocument();
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit.mock.calls[0][0]).toMatchObject({ category: 'subscription', title: 'Plan extension request', screenshot: null });
  expect(screen.getByRole('button', { name: 'Request extension' })).toBeDisabled();
});

test('"Continue in read-only mode" hides it, and it stays hidden for this end date', async () => {
  const { unmount: unmountFirst } = show(ended);
  fireEvent.click(screen.getByRole('button', { name: 'Continue in read-only mode' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  unmountFirst();
  const { unmount: unmountAgain } = show(ended);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  unmountAgain();
  show({ linked: true, plan_ended: { ended_at: '2026-02-01T00:00:00.000Z', contact: '' } });
  expect(screen.getByRole('dialog')).toBeInTheDocument();   // a new end date asks again
});
