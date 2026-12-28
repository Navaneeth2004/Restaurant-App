import { safeHex } from 'lib/browser/color';

/**
 * Thermal paper prints black or nothing. A fill that is not light becomes solid black (with white text on it), a light one becomes
 * plain paper. '' = no fill.
 */
export function isDarkFill(hex: string): boolean {
  if (hex === '') return false;
  const n = parseInt(safeHex(hex).slice(1), 16);
  const brightness = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
  return brightness < 200;
}
