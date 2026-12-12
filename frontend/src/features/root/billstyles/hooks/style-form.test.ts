import { DEFAULT_BILL_SPEC, newBlock } from 'lib/billing/bill-blocks';
import type { RootBillStyle } from 'types/office/bill-styles';
import { emptyStyleForm, styleProblem, toStyleForm, toStyleInput } from './style-form';

const style: RootBillStyle = { slug: 'classic', name: 'Classic', description: 'd', price: 99, published: false, spec: DEFAULT_BILL_SPEC, rules: [] };

test('a style becomes form text, and a copy gets a new name', () => {
  expect(toStyleForm(style)).toEqual({ name: 'Classic', description: 'd', price: '99', published: false, spec: DEFAULT_BILL_SPEC });
  expect(toStyleForm(style, true).name).toBe('Copy of Classic');
});

test('the form needs a name and a whole-number price', () => {
  const ok = { ...emptyStyleForm(), name: 'Neat' };
  expect(styleProblem(ok)).toBeNull();
  expect(styleProblem(emptyStyleForm())).toMatch(/name/);
  expect(styleProblem({ ...ok, price: '1.5' })).toMatch(/price/);
  expect(styleProblem({ ...ok, price: '' })).toMatch(/price/);
});

test('the design must keep one items and one totals block, and picture blocks need a picture', () => {
  const ok = { ...emptyStyleForm(), name: 'Neat' };
  const without = (type: string) => ({ ...ok, spec: { ...ok.spec, blocks: ok.spec.blocks.filter(b => b.type !== type) } });
  expect(styleProblem(without('items'))).toMatch(/items block/);
  expect(styleProblem(without('totals'))).toMatch(/totals block/);
  expect(styleProblem({ ...ok, spec: { ...ok.spec, blocks: [...ok.spec.blocks, newBlock('image')] } })).toMatch(/picture/);
  expect(styleProblem({ ...ok, spec: { ...ok.spec, blocks: [...ok.spec.blocks, { ...newBlock('image'), asset: 'a'.repeat(24) }] } })).toBeNull();
});

test('page text size and colours are checked', () => {
  const ok = { ...emptyStyleForm(), name: 'Neat' };
  expect(styleProblem({ ...ok, spec: { ...ok.spec, page: { ...ok.spec.page, size: 30 } } })).toMatch(/size/);
  expect(styleProblem({ ...ok, spec: { ...ok.spec, page: { ...ok.spec.page, accent: '#12' } } })).toMatch(/colours/);
});

test('the request is trimmed and the price is a number', () => {
  expect(toStyleInput({ ...emptyStyleForm(), name: ' Neat ', price: '49' })).toMatchObject({ name: 'Neat', price: 49, published: true });
});