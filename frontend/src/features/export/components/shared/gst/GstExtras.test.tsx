import { render, screen } from '@testing-library/react';
import GstExtras from './GstExtras';

const rate = (r: number, t: number) => ({ rate: r, taxable_value: t, central_tax: t * r / 200, state_ut_tax: t * r / 200 });

test('shows nothing when the period has one rate, no non-GST sales and no complimentary bills', () => {
  const { container } = render(<GstExtras rates={[rate(5, 100)]} nonGst={0} complimentary={{ count: 0, value: 0 }} sym="₹" />);
  expect(container).toBeEmptyDOMElement();
});

test('shows each rate, the non-GST value and the complimentary bills left out of the return', () => {
  render(<GstExtras rates={[rate(5, 100), rate(18, 50)]} nonGst={300} complimentary={{ count: 2, value: 450 }} sym="₹" />);
  expect(screen.getByText('By GST rate')).toBeInTheDocument();
  expect(screen.getByText('18% — Taxable Value')).toBeInTheDocument();
  expect(screen.getByText('Value of supplies not under GST')).toBeInTheDocument();
  expect(screen.getByText(/2 complimentary bills \(worth ₹450.00\) are not sales/)).toBeInTheDocument();
});
