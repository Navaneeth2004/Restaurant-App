import { MAX_PIN_LENGTH, MIN_PIN_LENGTH } from 'config/constants';

/** What the app shows once the account is closed (the server says the same). */
export const CLOSED_MESSAGE = 'This restaurant account was closed. Please contact support to reopen it.';

/** null when all three fields are filled in well enough to send (the server checks them for real). */
export function closeProblem(password: string, pin: string, code: string): string | null {
  if (!password) return 'Enter the owner password.';
  if (pin.length < MIN_PIN_LENGTH) return `Enter the admin PIN (${MIN_PIN_LENGTH}–${MAX_PIN_LENGTH} digits).`;
  if (code.length !== 6) return 'Enter the 6-digit code from the owner email.';
  return null;
}
