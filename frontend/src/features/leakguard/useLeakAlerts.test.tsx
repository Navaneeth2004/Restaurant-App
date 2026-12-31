import { renderHook } from '@testing-library/react';
import { useLeakAlerts } from './useLeakAlerts';

let mockHandler: ((a: { kind: string; text: string; at: string }) => void) | null = null;
const mockToast = jest.fn();
jest.mock('realtime/useSocketEvent', () => ({ useSocketEvent: (_e: string, h: (a: { kind: string; text: string; at: string }) => void) => { mockHandler = h; } }));
jest.mock('state/toast/useToast', () => ({ useToast: () => mockToast }));

const alert = { kind: 'discount', text: 'Asha gave a discount of ₹600.00', at: '2026-01-01T10:00:00Z' };

test('an admin sees the alert and the device buzzes', () => {
  const vibrate = jest.fn();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  renderHook(() => useLeakAlerts(true));
  mockHandler?.(alert);
  expect(mockToast).toHaveBeenCalledWith('Leak Guard: Asha gave a discount of ₹600.00', 'error');
  expect(vibrate).toHaveBeenCalled();
});

test('anyone else sees nothing', () => {
  mockToast.mockClear();
  renderHook(() => useLeakAlerts(false));
  mockHandler?.(alert);
  expect(mockToast).not.toHaveBeenCalled();
});
