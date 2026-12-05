import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-style';
import type { RootBillStyle } from 'types/office/bill-styles';
import { emptyStyleForm, styleProblem, toStyleForm, toStyleInput } from './style-form';

const style: RootBillStyle = { slug: 'classic', name: 'Classic', description: 'd', price: 99, published: false, spec: DEFAULT_BILL_SPEC, rules: [] };

test('a style becomes form text, and a copy gets a new name', () => {
  expect(toStyleForm(style)).toEqual({ name: 'Classic', description: 'd', price: '99', published: false, spec: DEFAULT_BILL_SPEC });
  expect(toStyleForm(style, true).name).toBe('Copy of Classic');
});

test('the form needs a name, a whole-number price and a sane text size and colour', () => {
  const ok = { ...emptyStyleForm(), name: 'Neat' };
  expect(styleProblem(ok)).toBeNull();
  expect(styleProblem(emptyStyleForm())).toMatch(/name/);
  expect(styleProblem({ ...ok, price: '1.5' })).toMatch(/price/);
  expect(styleProblem({ ...ok, price: '' })).toMatch(/price/);
  expect(styleProblem({ ...ok, spec: { ...ok.spec, size: 30 } })).toMatch(/size/);
  expect(styleProblem({ ...ok, spec: { ...ok.spec, accent: '#12' } })).toMatch(/colour/);
});

test('the request is trimmed and the price is a number', () => {
  expect(toStyleInput({ ...emptyStyleForm(), name: ' Neat ', price: '49' })).toMatchObject({ name: 'Neat', price: 49, published: true });
});
