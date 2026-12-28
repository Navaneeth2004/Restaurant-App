/** @jest-environment node */
import { qrPath } from './qr';

test('a QR code is a square path of dark modules (21 modules is the smallest version)', () => {
  const qr = qrPath('upi://pay?pa=a@b&cu=INR');
  expect(qr.size).toBeGreaterThanOrEqual(21);
  expect(qr.d.startsWith('M')).toBe(true);
  expect(qr.d).toMatch(/^(M\d+ \d+h\d+v1h-\d+z)+$/);
});

test('the same text always gives the same code', () => {
  expect(qrPath('hello').d).toBe(qrPath('hello').d);
  expect(qrPath('hello').d).not.toBe(qrPath('world').d);
});
