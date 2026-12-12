import { FONTS } from 'lib/billing/bill-doc';
import type { BillData } from 'lib/billing/bill-doc';
import type { BillStyleSpec, PrintOn } from 'types/core/bill-style';
import BlockView from './BlockViews';

const WHERE: Record<PrintOn, string> = { both: '', screen: 'bill-only-screen', thermal: 'bill-only-thermal' };

/** A bill drawn from a style: the blocks in order, each in its own box. The only place that turns a style into a bill. */
export default function BillDocument({ spec, data }: { spec: BillStyleSpec; data: BillData }) {
  const { page } = spec;
  return (
    <div className="bill-doc" style={{ background: page.bg, color: page.color, fontFamily: FONTS[page.font], fontSize: page.size }}>
      {spec.blocks.map(b => (
        <div key={b.id} className={`bill-block ${WHERE[b.print]}`} style={{ textAlign: b.align, padding: b.pad, background: b.bg || undefined }}>
          <BlockView block={b} data={data} />
        </div>
      ))}
    </div>
  );
}