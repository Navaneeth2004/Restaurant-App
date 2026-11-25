import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { closeAccount } from 'api/access/account.api';
import { ApiError } from 'api/errors';
import { WINDOW_EVENTS } from 'config/events';
import CloseAccountSection from './CloseAccountSection';

jest.mock('api/access/account.api', () => ({ closeAccount: jest.fn() }));
const mockClose = closeAccount as jest.Mock;
beforeEach(() => { mockClose.mockReset(); mockClose.mockResolvedValue({ success: true, closed_at: 'x' }); });

function toStepTwo() {
  render(<CloseAccountSection />);
  fireEvent.click(screen.getByRole('button', { name: 'Close account…' }));
  expect(screen.getByRole('button', { name: /Download backup/ })).toBeInTheDocument();       // the chance to keep a copy comes first
  expect(screen.getByRole('button', { name: /Download sales/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

test('it needs the owner password and an admin PIN, then closes and tells the app the device lost its restaurant', async () => {
  const lost = jest.fn();
  window.addEventListener(WINDOW_EVENTS.deviceLost, lost);
  toStepTwo();
  const go = screen.getByRole('button', { name: 'Close account' });
  expect(go).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Owner password'), { target: { value: 'secret-pw' } });
  expect(go).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Admin PIN'), { target: { value: '4826' } });
  fireEvent.click(go);
  await waitFor(() => expect(mockClose).toHaveBeenCalledWith('secret-pw', '4826'));
  await waitFor(() => expect(lost).toHaveBeenCalledTimes(1));
  expect((lost.mock.calls[0][0] as CustomEvent).detail).toMatchObject({ code: 'restaurant_suspended', message: expect.stringMatching(/closed/) });
  window.removeEventListener(WINDOW_EVENTS.deviceLost, lost);
});

test('a refusal is shown and nothing is closed on screen', async () => {
  mockClose.mockRejectedValue(new ApiError(403, 'The owner password or the admin PIN is not correct.'));
  const lost = jest.fn();
  window.addEventListener(WINDOW_EVENTS.deviceLost, lost);
  toStepTwo();
  fireEvent.change(screen.getByLabelText('Owner password'), { target: { value: 'wrong' } });
  fireEvent.change(screen.getByLabelText('Admin PIN'), { target: { value: '1111' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close account' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/not correct/);
  expect(lost).not.toHaveBeenCalled();
  window.removeEventListener(WINDOW_EVENTS.deviceLost, lost);
});

test('Back and Cancel leave the account alone', () => {
  toStepTwo();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(mockClose).not.toHaveBeenCalled();
});
