import { MAX_PIN_LENGTH, MIN_PIN_LENGTH } from 'config/constants';
import { isEmail } from 'lib/input/input';

export interface RegisterFields {
  restaurant_name: string; admin_name: string; email: string; phone: string;
  password: string; password2: string; admin_pin: string; admin_pin2: string;
}

/** The first thing wrong with the sign-up form, or null. Mirrors the server rules, so an empty form never reaches the server. */
export function registerProblem(f: RegisterFields): string | null {
  if (!f.restaurant_name.trim()) return 'Enter the restaurant name.';
  if (!f.admin_name.trim()) return 'Enter your name.';
  if (!isEmail(f.email.trim())) return 'Enter a valid email address.';
  const digits = f.phone.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length < 10 || digits.length > 15) return 'Enter a valid phone number.';
  if (f.password.length < 8) return 'The password needs at least 8 characters.';
  if (f.password !== f.password2) return 'Passwords do not match.';
  if (f.admin_pin.length < MIN_PIN_LENGTH) return `The admin PIN needs ${MIN_PIN_LENGTH} to ${MAX_PIN_LENGTH} digits.`;
  if (f.admin_pin !== f.admin_pin2) return 'PINs do not match.';
  return null;
}
