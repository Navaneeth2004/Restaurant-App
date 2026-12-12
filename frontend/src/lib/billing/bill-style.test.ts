import { billStyleCss } from './bill-style';
import { DEFAULT_BILL_SPEC } from './bill-blocks';

test('a style becomes variables the bill reads: accent, font and text size', () => {
  const css = billStyleCss({ ...DEFAULT_BILL_SPEC, page: { ...DEFAULT_BILL_SPEC.page, font: 'serif', size: 14, accent: '#0EA5E9' } }, '.bill-print-area', false);
  expect(css).toContain('.bill-print-area{');
  expect(css).toContain('--brand:#0ea5e9');
  expect(css).toContain('--bill-fs:14px');
  expect(css).toContain('Georgia');
});

test('only the real bill sets the paper width; a bad colour falls back instead of reaching the CSS', () => {
  expect(billStyleCss({ ...DEFAULT_BILL_SPEC, paper: '80mm' }, '.x', true)).toContain('@page bill{size:80mm auto;margin:0}');
  expect(billStyleCss(DEFAULT_BILL_SPEC, '.x', false)).not.toContain('@page');
  expect(billStyleCss({ ...DEFAULT_BILL_SPEC, page: { ...DEFAULT_BILL_SPEC.page, accent: 'red;}</style>' } }, '.x', false)).toContain('--brand:#f97316');
});