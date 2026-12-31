import { useMemo, useState } from 'react';
import Icon from 'components/ui/base/Icon';
import Modal from 'components/ui/base/Modal';
import { useSettings } from 'state/settings/useSettings';
import type { BillPaper, BillStyleSpec } from 'types/core/bill-style';
import BillDocument from '../document/BillDocument';
import { useBillPrint } from 'features/billing/hooks/print/useBillPrint';
import { useBillStyleSheet } from '../hooks/useBillStyleSheet';
import { previewKind, sampleBillData } from './sample-data';

type View = 'screen' | 'paper';
const VIEWS: ReadonlyArray<{ key: View; label: string }> = [{ key: 'paper', label: 'On paper' }, { key: 'screen', label: 'On screen' }];
const PAPERS: ReadonlyArray<BillPaper> = ['58mm', '80mm'];

/**
 * A style shown with this restaurant's own name, logo and tax rate: as it looks on screen and on a thermal roll. "Print demo" runs the
 * real bill printing (same rules, same page size), so the paper that comes out is exactly what the roll preview shows.
 */
export default function StylePreviewModal({ name, spec: base, onClose }: { name: string; spec: BillStyleSpec; onClose: () => void }) {
  const settings = useSettings();
  const print = useBillPrint();
  const [view, setView] = useState<View>('paper');
  const [paper, setPaper] = useState<BillPaper>(base.paper);
  const spec = useMemo<BillStyleSpec>(() => ({ ...base, paper }), [base, paper]);
  const data = useMemo(() => sampleBillData(settings, previewKind(base)), [settings, base]);
  useBillStyleSheet(spec, '.bill-print-area', true);

  return (
    <Modal title={`Preview of ${name}`} className="max-w-md bill-sheet bill-print-area bill-styled" padded={false} onClose={onClose}>
      <div className="bill-tabs no-print" role="tablist" aria-label="Preview">
        {VIEWS.map(v => <button key={v.key} type="button" role="tab" className="bill-tab" aria-selected={view === v.key} onClick={() => setView(v.key)}>{v.label}</button>)}
      </div>
      <div className="no-print flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 text-xs text-gray-500">
        <span className="mr-1">Paper roll</span>
        {PAPERS.map(p => <button key={p} type="button" className="bill-chip bill-chip-sm" aria-pressed={paper === p} onClick={() => setPaper(p)}>{p.replace('mm', ' mm')}</button>)}
      </div>
      <div className={`bill-body ${view === 'paper' ? 'bill-desk' : ''}`}>
        <div data-testid="bill-roll" className={view === 'paper' ? 'bill-thermal-sim' : ''} data-paper={paper}><BillDocument spec={spec} data={data} /></div>
      </div>
      <div className="bill-footer no-print">
        <div className="flex gap-2">
          <button type="button" className="bill-btn" onClick={print}><Icon name="printer" className="w-4 h-4" />Print demo</button>
          <button type="button" className="bill-btn" onClick={onClose}>Close</button>
        </div>
        <p style={{ textAlign: 'center', fontSize: 10, color: '#aaa', margin: '6px 0 0' }}>The demo uses sample dishes. Set the printer's paper size to <strong>{paper}</strong>.</p>
      </div>
    </Modal>
  );
}
