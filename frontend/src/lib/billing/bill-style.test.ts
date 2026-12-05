import { billStyleCss, DEFAULT_BILL_SPEC } from './bill-style';

test('a style becomes variables the bill reads: font, size, divider, accent, alignment', () => {
  const css = billStyleCss({ ...DEFAULT_BILL_SPEC, font: 'serif', size: 14, divider: 'solid', align: 'left', accent: '#0EA5E9' }, '.bill-print-area', false);
  expect(css).toContain('.bill-print-area{');
  expect(css).toContain('--brand:#0ea5e9');
  expect(css).toContain('--bill-fs:14px');
  expect(css).toContain('--bill-line:solid');
  expect(css).toContain('--bill-head-align:left');
  expect(css).toContain('Georgia');
});

test('the plain header sets light header colours and "no divider" removes the line', () => {
  const css = billStyleCss({ ...DEFAULT_BILL_SPEC, header: 'plain', divider: 'none' }, '.x', false);
  expect(css).toContain('--bill-head-bg:#fff');
  expect(css).toContain('--bill-line-w:0px');
  expect(css).not.toContain('--bill-line:');
  expect(billStyleCss(DEFAULT_BILL_SPEC, '.x', false)).not.toContain('--bill-head-bg');
});

test('only the real bill sets the paper size; a bad colour falls back instead of reaching the CSS', () => {
  expect(billStyleCss({ ...DEFAULT_BILL_SPEC, paper: '80mm' }, '.x', true)).toContain('@page bill{size:80mm auto;margin:0}');
  expect(billStyleCss(DEFAULT_BILL_SPEC, '.x', false)).not.toContain('@page');
  expect(billStyleCss({ ...DEFAULT_BILL_SPEC, accent: 'red;}</style>' }, '.x', false)).toContain('--brand:#f97316');
});
