import { render, screen } from '@testing-library/react';
import { DeviceContext } from 'state/device/device-context';
import type { DeviceStatus } from 'types/core/auth';
import PlanGraceBar from './PlanGraceBar';

const show = (status: DeviceStatus | null) => render(
  <DeviceContext.Provider value={{ status, offline: false, suspendedMessage: null, refresh: () => undefined }}><PlanGraceBar /></DeviceContext.Provider>,
);

test('nothing shows while the plan is running or already read-only', () => {
  show({ linked: true });
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('inside the grace days it says when read-only starts and who to contact', () => {
  show({ linked: true, plan_grace: { ended_at: '2026-01-05T10:00:00.000Z', read_only_at: '2026-01-12T10:00:00.000Z', contact: 'help@x.com' } });
  expect(screen.getByRole('status')).toHaveTextContent(/keep working until/);
  expect(screen.getByRole('status')).toHaveTextContent('help@x.com');
});
