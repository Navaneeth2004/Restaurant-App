import { render, screen } from '@testing-library/react';
import { DeviceContext } from 'state/device/device-context';
import type { DeviceStatus } from 'types/core/auth';
import ActionButtons from './ActionButtons';

const props = { busy: false, hasCart: true, hasTable: true, hasBillable: true, hasActiveRound: false, onSend: jest.fn(), onBill: jest.fn(), onClear: jest.fn() };
const show = (status: DeviceStatus | null) => render(
  <DeviceContext.Provider value={{ status, offline: false, suspendedMessage: null, refresh: () => undefined }}><ActionButtons {...props} /></DeviceContext.Provider>,
);

test('normally the order buttons work', () => {
  show({ linked: true });
  expect(screen.getByRole('button', { name: 'Send to Kitchen' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Generate Bill' })).toBeEnabled();
});

test('after the plan ended the order and bill buttons are disabled and say why', () => {
  show({ linked: true, plan_ended: { ended_at: '2026-01-01T00:00:00Z', contact: '' } });
  expect(screen.getByRole('button', { name: 'Send to Kitchen' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Generate Bill' })).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent(/read-only/);
});
