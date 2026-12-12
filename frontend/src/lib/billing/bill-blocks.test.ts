import { addBlock, DEFAULT_BILL_SPEC, duplicateBlock, isRequired, moveBlock, newBlock, removeBlock, replaceBlock } from './bill-blocks';

const ids = (s: typeof DEFAULT_BILL_SPEC): string[] => s.blocks.map(b => b.id);

test('the standard design has exactly one items and one totals block', () => {
  expect(DEFAULT_BILL_SPEC.blocks.filter(b => b.type === 'items')).toHaveLength(1);
  expect(DEFAULT_BILL_SPEC.blocks.filter(b => b.type === 'totals')).toHaveLength(1);
});

test('the items and totals blocks cannot be removed or duplicated; others can', () => {
  const items = DEFAULT_BILL_SPEC.blocks.find(isRequired);
  expect(items).toBeDefined();
  expect(removeBlock(DEFAULT_BILL_SPEC, 'items001').blocks).toHaveLength(DEFAULT_BILL_SPEC.blocks.length);
  expect(duplicateBlock(DEFAULT_BILL_SPEC, 'total001')).toBe(DEFAULT_BILL_SPEC);
  expect(removeBlock(DEFAULT_BILL_SPEC, 'rule0001').blocks).toHaveLength(DEFAULT_BILL_SPEC.blocks.length - 1);
  const dup = duplicateBlock(DEFAULT_BILL_SPEC, 'rule0001');
  expect(dup.blocks).toHaveLength(DEFAULT_BILL_SPEC.blocks.length + 1);
  expect(new Set(ids(dup)).size).toBe(dup.blocks.length);
});

test('blocks are added at the end, replaced by id and moved without mutating the input', () => {
  const before = JSON.stringify(DEFAULT_BILL_SPEC);
  const added = addBlock(DEFAULT_BILL_SPEC, 'spacer');
  expect(added.blocks[added.blocks.length - 1].type).toBe('spacer');
  const changed = replaceBlock(added, { ...newBlock('text'), id: 'text0001', text: 'Hello' });
  expect(changed.blocks.find(b => b.id === 'text0001')).toMatchObject({ text: 'Hello' });
  expect(ids(moveBlock(DEFAULT_BILL_SPEC, 'text0001', 'logo0001'))[0]).toBe('text0001');
  expect(moveBlock(DEFAULT_BILL_SPEC, 'nope', 'logo0001')).toBe(DEFAULT_BILL_SPEC);
  expect(JSON.stringify(DEFAULT_BILL_SPEC)).toBe(before);
});