import { useMemo } from 'react';
import { useBillStyleSheet } from '../hooks/useBillStyleSheet';
import BillDocument from '../document/BillDocument';
import { previewKind, sampleBillData } from 'features/billing/preview/sample-data';
import type { BillStyleSpec } from 'types/core/bill-style';

/**
 * A sample bill drawn with a style, by the same renderer as the real bill. `scrollable` lets the wheel and touch scroll a long bill (the small card previews stay inert). `id` must be slug-like (it names the CSS scope).
 * mode "thermal" is a roll of real width, drawn by the same rules as the printed bill: black and white, only the blocks meant for paper.
 */
export default function BillPreview({ spec, id, mode = 'screen', scrollable = false }: { spec: BillStyleSpec; id: string; mode?: 'screen' | 'thermal'; scrollable?: boolean }) {
  useBillStyleSheet(spec, `[data-bill-preview="${id}"]`, false);
  const data = useMemo(() => sampleBillData(undefined, previewKind(spec)), [spec]);
  return (
    <div data-bill-preview={id} data-paper={spec.paper} aria-hidden="true" className={`bill-sheet rounded-xl border border-surface-border select-none ${scrollable ? '' : 'pointer-events-none'} ${mode === 'thermal' ? 'bill-thermal-sim' : ''}`}>
      <div className="bill-body"><BillDocument spec={spec} data={data} /></div>
    </div>
  );
}
