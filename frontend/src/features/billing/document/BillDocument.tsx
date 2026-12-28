import { FONTS } from 'lib/billing/bill-doc';
import { hasNothingToShow } from 'lib/billing/details/bill-details';
import { isDarkFill } from 'lib/billing/thermal/bill-tone';
import type { BillData } from 'lib/billing/bill-doc';
import type { BillStyleSpec, PrintOn } from 'types/core/bill-style';
import BlockView from './BlockViews';

const WHERE: Record<PrintOn, string> = { both: '', screen: 'bill-only-screen', thermal: 'bill-only-thermal' };

/** A bill drawn from a style: the blocks in order, each in its own box. The only place that turns a style into a bill. */
export default function BillDocument({ spec, data }: { spec: BillStyleSpec; data: BillData }) {
  const { page } = spec;
  return (
    <div className="bill-doc" data-paper={spec.paper} style={{ background: page.bg, color: page.color, fontFamily: FONTS[page.font], fontSize: page.size }}>
      {spec.blocks.filter(b => !hasNothingToShow(b, data)).map(b => (
        <div key={b.id} className={`bill-block ${WHERE[b.print]}`} data-tone={isDarkFill(b.bg) ? 'dark' : undefined} style={{ textAlign: b.align, padding: b.pad, background: b.bg || undefined }}>
          <div className="bill-gutter" data-testid="bill-gutter"><BlockView block={b} data={data} /></div>
        </div>
      ))}
    </div>
  );
}