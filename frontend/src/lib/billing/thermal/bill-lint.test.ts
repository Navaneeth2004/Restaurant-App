import { DEFAULT_BILL_SPEC, newBlock } from 'lib/billing/bill-blocks';
import { thermalTips } from './bill-lint';

test('the standard bill has no thermal tips', () => {
  expect(thermalTips(DEFAULT_BILL_SPEC)).toEqual([]);
});

test('small text and pictures that print on paper are flagged; screen-only blocks are not', () => {
  const small = { ...newBlock('text'), size: 9 };
  const art = { ...newBlock('image'), asset: 'a'.repeat(24) };
  const hidden = { ...newBlock('text'), size: 9, print: 'screen' as const };
  const tips = thermalTips({ ...DEFAULT_BILL_SPEC, blocks: [...DEFAULT_BILL_SPEC.blocks, small, art, hidden] });
  expect(tips).toHaveLength(2);
  expect(tips[0]).toContain('Text');
  expect(tips[1]).toContain('Picture');
});

test('a QR wider than a 58 mm roll is flagged, but not on an 80 mm roll', () => {
  const wide = { ...newBlock('upi'), size: 220 };
  expect(thermalTips({ ...DEFAULT_BILL_SPEC, blocks: [...DEFAULT_BILL_SPEC.blocks, wide] })).toHaveLength(1);
  expect(thermalTips({ ...DEFAULT_BILL_SPEC, paper: '80mm', blocks: [...DEFAULT_BILL_SPEC.blocks, wide] })).toEqual([]);
});
