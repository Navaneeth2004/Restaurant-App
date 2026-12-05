import { useEffect } from 'react';
import { billStyleCss } from 'lib/billing/bill-style';
import type { BillStyleSpec } from 'types/core/bill-style';

/** Adds the style's CSS to the page while the component is shown (and removes it after). null = the standard look: nothing is added. */
export function useBillStyleSheet(spec: BillStyleSpec | null, selector: string, withPage: boolean): void {
  useEffect(() => {
    if (!spec) return undefined;
    const tag = document.createElement('style');
    tag.textContent = billStyleCss(spec, selector, withPage);
    document.head.appendChild(tag);
    return () => { tag.remove(); };
  }, [spec, selector, withPage]);
}
