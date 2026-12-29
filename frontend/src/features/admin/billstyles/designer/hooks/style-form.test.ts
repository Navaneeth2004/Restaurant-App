import { DEFAULT_BILL_SPEC, newBlock } from 'lib/billing/bill-blocks';
import type { BillStyle } from 'types/core/bill-style';
import { emptyStyleForm, styleProblem, toStyleForm, toStyleInput } from './style-form';

const style: BillStyle = { slug: 'classic', name: 'Classic', description: 'd', builtin: false, selected: false, spec: DEFAULT_BILL_SPEC };

test('a style becomes form text, and a copy gets a new name', () => {
  expect(toStyleForm(style)).toEqual({ name: 'Classic', description: 'd', spec: DEFAULT_BILL_SPEC });
  expect(toStyleForm(style, true).name).toBe('Copy of Classic');
});

test('the form needs a name', () => {
  expect(styleProblem({ ...emptyStyleForm(), name: 'Neat' })).toBeNull();
  expect(styleProblem(emptyStyleForm())).toMatch(/name/);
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

test('the request is trimmed', () => {
  expect(toStyleInput({ ...emptyStyleForm(), name: ' Neat ', description: ' x ' })).toMatchObject({ name: 'Neat', description: 'x' });
});