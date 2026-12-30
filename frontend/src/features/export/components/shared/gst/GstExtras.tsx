import { formatMoney } from 'lib/format/money';
import type { RateBucket } from 'types/office/export';
import { nonGstRows, rateRows } from 'features/export/hooks/gst-rows';
import AmountTable from 'features/export/components/shared/AmountTable';

interface Props { rates: ReadonlyArray<RateBucket>; nonGst: number; complimentary?: { count: number; value: number }; sym: string }

/** What a period with several GST rates, items outside GST, or complimentary bills adds to a return. Nothing shows when the period has none of those. */
export default function GstExtras({ rates, nonGst, complimentary, sym }: Props) {
  const byRate = rateRows(rates);
  const outside = nonGstRows(nonGst);
  if (byRate.length === 0 && outside.length === 0 && !complimentary?.count) return null;
  return (
    <>
      {byRate.length > 0 && <AmountTable title="By GST rate" subtitle="The period has items at more than one rate: enter each rate on its own line of the return." sym={sym} rows={byRate} />}
      {outside.length > 0 && <AmountTable title="Not under GST" subtitle="Items sold with no GST (for example liquor). They go in the nil-rated / non-GST table, with no tax. State VAT and excise are not worked out here." sym={sym} rows={outside} />}
      {!!complimentary?.count && (
        <p className="rounded-xl border border-surface-border bg-surface-card px-4 py-3 text-zinc-500 text-xs leading-relaxed">
          {complimentary.count} complimentary bill{complimentary.count === 1 ? '' : 's'} (worth {formatMoney(complimentary.value, sym)}) are not sales and are left out of this return.
        </p>
      )}
    </>
  );
}
