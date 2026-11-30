import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { closeAccount, sendCloseCode } from 'api/access/account.api';
import { ApiError } from 'api/errors';
import { WINDOW_EVENTS } from 'config/events';
import CloseAccountSection from './CloseAccountSection';

jest.mock('api/access/account.api', () => ({ closeAccount: jest.fn(), sendCloseCode: jest.fn() }));
const mockClose = closeAccount as jest.Mock;
const mockSend = sendCloseCode as jest.Mock;
beforeEach(() => {
  mockClose.mockReset(); mockClose.mockResolvedValue({ success: true, closed_at: 'x' });
  mockSend.mockReset(); mockSend.mockResolvedValue({ success: true, email: 'o***@gmail.com' });
});

function toStepTwo() {
  render(<CloseAccountSection />);
  fireEvent.click(screen.getByRole('button', { name: 'Close account…' }));
  expect(screen.getByRole('button', { name: /Download backup/ })).toBeInTheDocument();       // the chance to keep a copy comes first
  expect(screen.getByRole('button', { name: /Download sales/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
}
const fill = (password: string, pin: string, code: string) => {
  fireEvent.change(screen.getByLabelText('Owner password'), { target: { value: password } });
  fireEvent.change(screen.getByLabelText('Admin PIN'), { target: { value: pin } });
  fireEvent.change(screen.getByLabelText('Email code'), { target: { value: code } });
};

test('every download asks for the admin PIN first, even when the admin lock is off', () => {
  render(<CloseAccountSection />);
  fireEvent.click(screen.getByRole('button', { name: 'Close account…' }));
  fireEvent.click(screen.getByRole('button', { name: /Download backup/ }));
  expect(screen.getByRole('dialog', { name: 'Admin PIN required' })).toBeInTheDocument();
});

test('it needs password, admin PIN and the emailed code, then closes and tells the app the device lost its restaurant', async () => {
  const lost = jest.fn();
  window.addEventListener(WINDOW_EVENTS.deviceLost, lost);
  toStepTwo();
  const go = screen.getByRole('button', { name: 'Close account' });
  expect(go).toBeDisabled();
  fill('secret-pw', '4826', '');
  expect(go).toBeDisabled();                                   // no code yet
  fill('secret-pw', '4826', '123456');
  fireEvent.click(go);
  await waitFor(() => expect(mockClose).toHaveBeenCalledWith('secret-pw', '4826', '123456'));
  await waitFor(() => expect(lost).toHaveBeenCalledTimes(1));
  expect((lost.mock.calls[0][0] as CustomEvent).detail).toMatchObject({ code: 'restaurant_suspended', message: expect.stringMatching(/closed/) });
  window.removeEventListener(WINDOW_EVENTS.deviceLost, lost);
});

test('"Email me a code" asks the server and says where it went', async () => {
  toStepTwo();
  fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  expect(await screen.findByText(/Code sent to o\*\*\*@gmail\.com/)).toBeInTheDocument();
  expect(mockSend).toHaveBeenCalledTimes(1);
});

test('a refusal is shown and nothing is closed on screen', async () => {
  mockClose.mockRejectedValue(new ApiError(403, 'The owner password, the admin PIN or the email code is not correct.'));
  const lost = jest.fn();
  window.addEventListener(WINDOW_EVENTS.deviceLost, lost);
  toStepTwo();
  fill('wrong', '1111', '000000');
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
