import { safeHex } from 'lib/browser/color';
import type { BillStyleSpec } from 'types/core/bill-style';
import { FONTS } from './bill-doc';

/**
 * The CSS of a style: variables that bill.css and print.css read, scoped to `selector` (the real bill, or one preview).
 * Every value comes from a fixed list or a checked colour, so nothing a style says can inject CSS.
 * `withPage` also sets the paper width of the printed page (only the real bill does that).
 */
export function billStyleCss(spec: BillStyleSpec, selector: string, withPage: boolean): string {
  const { page } = spec;
  const vars = `--brand:${safeHex(page.accent)};--bill-font:${FONTS[page.font]};--bill-fs:${page.size}px;`;
  return `${selector}{${vars}}${withPage ? `@page bill{size:${spec.paper} auto;margin:0}` : ''}`;
}