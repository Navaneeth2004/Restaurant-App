import { MAX_PIN_LENGTH, MIN_PIN_LENGTH } from 'config/constants';

/** The first thing wrong with the "choose your name and PIN" form, or null (the server checks again, including weak and taken PINs). */
export function setupProblem(name: string, pin: string, confirm: string): string | null {
  if (!name.trim()) return 'Enter your name.';
  if (pin.length < MIN_PIN_LENGTH) return `The PIN needs ${MIN_PIN_LENGTH} to ${MAX_PIN_LENGTH} digits.`;
  if (pin !== confirm) return 'PINs do not match.';
  return null;
}
