import { upiLink } from './upi';

test('a payment link carries the payee and the bill total', () => {
  expect(upiLink('cafe@okhdfc', 'Cafe Subash', 357)).toBe('upi://pay?pa=cafe@okhdfc&pn=Cafe%20Subash&am=357&cu=INR');
  expect(upiLink('cafe@okhdfc', 'Cafe', 30.91)).toContain('am=30.91');
});

test('without an amount the customer types it; without a name only the ID is sent', () => {
  expect(upiLink('cafe@okhdfc', '', null)).toBe('upi://pay?pa=cafe@okhdfc&cu=INR');
});

test('a name cannot add parameters to the link', () => {
  expect(upiLink('a@b', 'x&am=1', null)).toBe('upi://pay?pa=a@b&pn=x%26am%3D1&cu=INR');
});
